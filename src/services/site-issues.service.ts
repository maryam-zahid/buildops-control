import "server-only";

import { Role, SiteIssueStatus } from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { requireProjectAccess } from "@/lib/project-access";
import { siteActivityError } from "@/lib/project-status-rules";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { breakdownFromSiteIssue, nextSiteIssueCode } from "@/services/equipment-breakdown.service";

import {
  reportSiteIssueSchema,
  resolveSiteIssueSchema,
} from "@/validations/site-issue.schema";

import type { SiteIssueItem } from "@/types/site-issue.types";

/* ========================================
   SITE ISSUE REPORTS (MODULE 3)
   Who reports: a worker on a task assigned to them, or the task's
   site supervisor. Who resolves: the task's supervisor or the
   project's Project Manager. Issues are never deleted; they are
   resolved with a note. Module 9 links delays to these records.
======================================== */

const issueSelect = {
  id: true,
  code: true,
  projectId: true,
  taskId: true,
  type: true,
  description: true,
  equipmentName: true,
  estimatedDelayDays: true,
  status: true,
  resolvedAt: true,
  resolutionNote: true,
  createdAt: true,
  project: { select: { name: true } },
  task: { select: { name: true, supervisorId: true } },
  reportedBy: { select: { firstName: true, lastName: true } },
  resolvedBy: { select: { firstName: true, lastName: true } },
} satisfies Prisma.SiteIssueSelect;

type IssueRow = Prisma.SiteIssueGetPayload<{ select: typeof issueSelect }>;

type Viewer = { id: string; role: Role };

/* PM projects for the viewer (they can resolve any issue there). */
async function managedProjectIds(viewer: Viewer) {
  if (viewer.role !== Role.PROJECT_MANAGER) {
    return new Set<string>();
  }

  const memberships = await prisma.projectMember.findMany({
    where: { userId: viewer.id },
    select: { projectId: true },
  });

  return new Set(memberships.map((membership) => membership.projectId));
}

function toIssueItem(
  issue: IssueRow,
  viewer: Viewer,
  managed: Set<string>
): SiteIssueItem {
  const canResolve =
    issue.status === SiteIssueStatus.OPEN &&
    (issue.task?.supervisorId === viewer.id || managed.has(issue.projectId));

  return {
    id: issue.id,
    code: issue.code,
    projectId: issue.projectId,
    projectName: issue.project.name,
    type: issue.type,
    taskId: issue.taskId,
    taskName: issue.task?.name ?? "Whole site",
    equipmentName: issue.equipmentName,
    description: issue.description,
    delayDays: issue.estimatedDelayDays,
    reportedByName: `${issue.reportedBy.firstName} ${issue.reportedBy.lastName}`,
    reportedAt: issue.createdAt.toISOString(),
    status: issue.status,
    resolvedByName: issue.resolvedBy
      ? `${issue.resolvedBy.firstName} ${issue.resolvedBy.lastName}`
      : null,
    resolvedAt: issue.resolvedAt?.toISOString() ?? null,
    resolutionNote: issue.resolutionNote,
    canResolve,
  };
}

/* ========================================
   READ OPERATIONS
======================================== */

/* Site screen: a worker sees what they reported; a supervisor sees
   issues on the tasks they supervise and anything they reported. */

export async function getMySiteIssues(): Promise<SiteIssueItem[]> {
  const user = await requirePermission(Permission.SITE_ISSUE_REPORT);

  const where: Prisma.SiteIssueWhereInput =
    user.role === Role.SITE_SUPERVISOR
      ? { OR: [{ reportedById: user.id }, { task: { supervisorId: user.id } }] }
      : { reportedById: user.id };

  const issues = await prisma.siteIssue.findMany({
    where,
    select: issueSelect,
    orderBy: { createdAt: "desc" },
    take: 200,
  });

  return issues.map((issue) => toIssueItem(issue, user, new Set()));
}

/* Project Site Reports page (PM, Admin, Supervisor). */

export async function getProjectSiteIssues(
  projectId: string
): Promise<SiteIssueItem[]> {
  const user = await requireProjectAccess(projectId, Permission.SITE_REPORT_VIEW);

  const [issues, managed] = await Promise.all([
    prisma.siteIssue.findMany({
      where: { projectId },
      select: issueSelect,
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
    managedProjectIds(user),
  ]);

  return issues.map((issue) => toIssueItem(issue, user, managed));
}

/* ========================================
   WRITE OPERATIONS
======================================== */

export async function reportSiteIssue(input: unknown) {
  const user = await requirePermission(Permission.SITE_ISSUE_REPORT);

  if (user.role !== Role.WORKER && user.role !== Role.SITE_SUPERVISOR) {
    throw new DomainError("Site issues are reported by workers and site supervisors.");
  }

  const data = reportSiteIssueSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      // The reporter must work on the task: assigned worker or its supervisor.
      const task = await tx.task.findFirst({
        where: {
          id: data.taskId,
          project: { members: { some: { userId: user.id } } },
          ...(user.role === Role.WORKER
            ? { assignments: { some: { workerId: user.id, unassignedAt: null } } }
            : { supervisorId: user.id }),
        },
        select: {
          id: true,
          name: true,
          projectId: true,
          project: { select: { status: true } },
        },
      });

      if (!task) {
        throw new DomainError("Select one of your own tasks.", "taskId");
      }

      const statusError = siteActivityError(task.project.status, "REPORT_ISSUE");

      if (statusError) {
        throw new DomainError(statusError, "taskId");
      }

      // A register machine must be booked on this task (open allocation).
      const booking =
        data.type === "EQUIPMENT_BREAKDOWN" && data.equipmentId
          ? await tx.equipmentAllocation.findFirst({
              where: { equipmentId: data.equipmentId, taskId: task.id, releasedAt: null },
              select: { equipment: { select: { id: true, code: true, name: true, status: true } } },
            })
          : null;

      if (data.type === "EQUIPMENT_BREAKDOWN" && data.equipmentId && !booking) {
        throw new DomainError("Choose equipment that is allocated to this task.", "equipmentId");
      }

      const code = await nextSiteIssueCode(tx, task.projectId);
      const equipmentName = booking
        ? `${booking.equipment.code} ${booking.equipment.name}`
        : data.type === "EQUIPMENT_BREAKDOWN"
          ? data.equipmentName
          : null;

      const issue = await tx.siteIssue.create({
        data: {
          projectId: task.projectId,
          code,
          taskId: task.id,
          type: data.type,
          description: data.description,
          equipmentName,
          equipmentId: booking?.equipment.id ?? null,
          estimatedDelayDays: data.estimatedDelayDays,
          reportedById: user.id,
        },
        select: { id: true, code: true },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "SITE_ISSUE_REPORTED",
          entityType: "SiteIssue",
          entityId: issue.id,
          description: `Reported ${issue.code} (${data.type.replaceAll("_", " ").toLowerCase()}) on ${task.name}.`,
          metadata: {
            projectId: task.projectId,
            taskId: task.id,
            type: data.type,
            estimatedDelayDays: data.estimatedDelayDays,
            equipmentId: booking?.equipment.id ?? null,
          },
        },
        tx
      );

      const equipmentUnderRepair = booking
        ? await breakdownFromSiteIssue(tx, {
            equipment: booking.equipment,
            issue,
            taskName: task.name,
            description: data.description,
            userId: user.id,
          })
        : false;

      return { ...issue, equipmentName, equipmentUnderRepair };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function resolveSiteIssue(input: unknown) {
  // Supervisors and Project Managers both hold SITE_REPORT_VIEW; workers do not.
  const user = await requirePermission(Permission.SITE_REPORT_VIEW);

  const data = resolveSiteIssueSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const issue = await tx.siteIssue.findUnique({
        where: { id: data.issueId },
        select: {
          id: true,
          code: true,
          status: true,
          projectId: true,
          project: { select: { status: true } },
          task: { select: { supervisorId: true } },
        },
      });

      if (!issue) {
        throw new DomainError("Issue not found.");
      }

      const isSupervisor = issue.task?.supervisorId === user.id;

      const isManager =
        user.role === Role.PROJECT_MANAGER &&
        (await tx.projectMember.count({
          where: { projectId: issue.projectId, userId: user.id },
        })) > 0;

      if (!isSupervisor && !isManager) {
        throw new DomainError(
          "Only the task's site supervisor or the Project Manager can resolve this issue."
        );
      }

      if (issue.status !== SiteIssueStatus.OPEN) {
        throw new DomainError("This issue is already resolved.");
      }

      const statusError = siteActivityError(issue.project.status, "RESOLVE_ISSUE");

      if (statusError) {
        throw new DomainError(statusError);
      }

      await tx.siteIssue.update({
        where: { id: issue.id },
        data: {
          status: SiteIssueStatus.RESOLVED,
          resolvedById: user.id,
          resolvedAt: new Date(),
          resolutionNote: data.resolutionNote,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "SITE_ISSUE_RESOLVED",
          entityType: "SiteIssue",
          entityId: issue.id,
          description: `Resolved ${issue.code}.`,
          metadata: { projectId: issue.projectId, resolutionNote: data.resolutionNote },
        },
        tx
      );

      return { code: issue.code };
    },
    { isolationLevel: "Serializable" }
  );
}
