import "server-only";

import {
  DelayLinkStatus,
  DelayRecordType,
  ProjectStatus,
  Role,
  SiteIssueStatus,
  TaskStatus,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { siteActivityError } from "@/lib/project-status-rules";
import {
  nextDelayCode,
  pickSuggestions,
  suggestDelayCauses,
  type CauseSuggestion,
  type DelayRecordTypeValue,
} from "@/lib/delay-rules";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { computeProjectReadiness } from "@/services/readiness.service";
import { reportDelaySchema } from "@/validations/delay.schema";

import type { DelayReportOptions, MyDelayReportItem } from "@/types/delay.types";

/* ========================================
   DELAY REPORTS (MODULE 9): REPORTING
   Worker: on a task assigned to them. Site Supervisor: on a task they
   supervise. The task's readiness blockers and warnings are offered
   as causes; the reporter ticks the ones that apply, and they are
   saved as SUGGESTED links for the Project Manager to review.
======================================== */

type Client = Prisma.TransactionClient | typeof prisma;

/* The record's state at link time; compared later to show changes. */

export async function evidenceSnapshot(
  client: Client,
  recordType: DelayRecordTypeValue,
  recordId: string
): Promise<Record<string, string | number | null> | null> {
  switch (recordType) {
    case "TASK": {
      const task = await client.task.findUnique({
        where: { id: recordId },
        select: { status: true, progressPercent: true },
      });
      return task ? { status: task.status, progressPercent: task.progressPercent } : null;
    }
    case "SITE_ISSUE": {
      const issue = await client.siteIssue.findUnique({ where: { id: recordId }, select: { status: true } });
      return issue ? { status: issue.status } : null;
    }
    case "INSPECTION": {
      // Latest hold-point result of the same task.
      const inspection = await client.inspection.findUnique({ where: { id: recordId }, select: { taskId: true } });
      if (!inspection) return null;
      const latest = await client.inspection.findFirst({
        where: { taskId: inspection.taskId },
        orderBy: { attempt: "desc" },
        select: { code: true, result: true },
      });
      return latest ? { latestInspection: latest.code, result: latest.result } : null;
    }
    case "ASSIGNMENT": {
      const task = await client.task.findUnique({
        where: { id: recordId },
        select: { supervisorId: true, _count: { select: { assignments: { where: { unassignedAt: null } } } } },
      });
      return task ? { supervisor: task.supervisorId ? "assigned" : "none", activeWorkers: task._count.assignments } : null;
    }
  }
}

/* Owner shown beside a record (never a fault label). */

async function ownerLabel(client: Client, recordType: DelayRecordTypeValue, recordId: string): Promise<string | null> {
  const name = (user: { firstName: string; lastName: string } | null | undefined) =>
    user ? `${user.firstName} ${user.lastName}` : null;

  if (recordType === "TASK" || recordType === "ASSIGNMENT") {
    const task = await client.task.findUnique({
      where: { id: recordId },
      select: { supervisor: { select: { firstName: true, lastName: true } } },
    });
    const supervisor = name(task?.supervisor);
    return supervisor ? `Task supervisor: ${supervisor}` : "Task supervisor: not assigned";
  }

  if (recordType === "SITE_ISSUE") {
    const issue = await client.siteIssue.findUnique({
      where: { id: recordId },
      select: { reportedBy: { select: { firstName: true, lastName: true } } },
    });
    return issue ? `Reported by: ${name(issue.reportedBy)}` : null;
  }

  const inspection = await client.inspection.findUnique({
    where: { id: recordId },
    select: { inspector: { select: { firstName: true, lastName: true } } },
  });
  return inspection ? `Inspector: ${name(inspection.inspector)}` : null;
}

/* Tasks the user may report on, with suggestions and open issues. */

async function reportableTasks(user: { id: string; role: Role }) {
  return prisma.task.findMany({
    where: {
      status: { not: TaskStatus.COMPLETED },
      project: {
        status: { in: [ProjectStatus.ACTIVE, ProjectStatus.ON_HOLD] },
        members: { some: { userId: user.id } },
      },
      ...(user.role === Role.WORKER
        ? { assignments: { some: { workerId: user.id, unassignedAt: null } } }
        : { supervisorId: user.id }),
    },
    select: {
      id: true,
      name: true,
      projectId: true,
      project: { select: { name: true } },
      siteIssues: {
        where: { status: SiteIssueStatus.OPEN },
        select: { id: true, code: true, type: true, description: true },
        orderBy: { createdAt: "desc" },
      },
    },
    orderBy: [{ projectId: "asc" }, { earlyStart: "asc" }],
  });
}

async function suggestionsFor(projectId: string, taskIds: string[]) {
  const [{ rows }, issues] = await Promise.all([
    computeProjectReadiness(projectId, taskIds),
    prisma.siteIssue.findMany({ where: { projectId, status: SiteIssueStatus.OPEN }, select: { id: true, type: true } }),
  ]);
  const issueTypes = Object.fromEntries(issues.map((issue) => [issue.id, issue.type]));

  return new Map(rows.map((row) => [row.taskId, suggestDelayCauses(row.taskId, row.readiness, issueTypes)]));
}

function assertReporterRole(role: Role) {
  if (role !== Role.WORKER && role !== Role.SITE_SUPERVISOR) {
    throw new DomainError("Delays are reported by workers and site supervisors.");
  }
}

export async function getDelayReportOptions(): Promise<DelayReportOptions> {
  const user = await requirePermission(Permission.SITE_ISSUE_REPORT);

  if (user.role !== Role.WORKER && user.role !== Role.SITE_SUPERVISOR) {
    return { tasks: [] };
  }

  const tasks = await reportableTasks(user);
  const byProject = new Map<string, string[]>();
  for (const task of tasks) {
    byProject.set(task.projectId, [...(byProject.get(task.projectId) ?? []), task.id]);
  }

  const suggestions = new Map<string, CauseSuggestion[]>();
  for (const [projectId, taskIds] of byProject) {
    for (const [taskId, list] of await suggestionsFor(projectId, taskIds)) {
      suggestions.set(taskId, list);
    }
  }

  return {
    tasks: tasks.map((task) => ({
      id: task.id,
      name: task.name,
      projectName: task.project.name,
      suggestions: suggestions.get(task.id) ?? [],
      openIssues: task.siteIssues,
    })),
  };
}

export async function reportDelay(input: unknown) {
  const user = await requirePermission(Permission.SITE_ISSUE_REPORT);
  assertReporterRole(user.role);

  const data = reportDelaySchema.parse(input);

  // Suggestions are recalculated on the server: the form cannot invent links.
  const task = (await reportableTasks(user)).find((item) => item.id === data.taskId);

  if (!task) {
    throw new DomainError("Select one of your own unfinished tasks.", "taskId");
  }

  const offered = (await suggestionsFor(task.projectId, [task.id])).get(task.id) ?? [];
  const { picked, unknown } = pickSuggestions(offered, data.suggestionKeys);

  if (unknown.length > 0) {
    throw new DomainError("One of the selected causes is no longer valid. Reload the page and try again.", "suggestionKeys");
  }

  return prisma.$transaction(
    async (tx) => {
      const project = await tx.project.findUniqueOrThrow({ where: { id: task.projectId }, select: { status: true } });
      const statusError = siteActivityError(project.status, "REPORT_DELAY");
      if (statusError) {
        throw new DomainError(statusError, "taskId");
      }

      if (data.siteIssueId) {
        const issue = await tx.siteIssue.findFirst({
          where: { id: data.siteIssueId, taskId: task.id, status: SiteIssueStatus.OPEN },
          select: { id: true },
        });
        if (!issue) {
          throw new DomainError("Select an open issue on the same task.", "siteIssueId");
        }
      }

      const code = nextDelayCode(await tx.delayReport.count({ where: { projectId: task.projectId } }));

      const delay = await tx.delayReport.create({
        data: {
          projectId: task.projectId,
          code,
          taskId: task.id,
          reportedById: user.id,
          causeType: data.causeType,
          description: data.description,
          estimatedDays: data.estimatedDays,
          siteIssueId: data.siteIssueId,
        },
        select: { id: true, code: true },
      });

      // The linked site issue is always kept as evidence.
      const links = [...picked];
      if (data.siteIssueId && !links.some((link) => link.recordType === "SITE_ISSUE" && link.recordId === data.siteIssueId)) {
        const issue = task.siteIssues.find((item) => item.id === data.siteIssueId);
        if (issue) {
          links.push({
            key: `SITE_ISSUE:${issue.id}`,
            causeType: data.causeType,
            recordType: "SITE_ISSUE",
            recordId: issue.id,
            label: issue.code,
            detail: issue.description,
          });
        }
      }

      for (const link of links) {
        await tx.delayCauseLink.create({
          data: {
            delayId: delay.id,
            causeType: link.causeType,
            recordType: link.recordType as DelayRecordType,
            recordId: link.recordId,
            label: link.label,
            detail: link.detail,
            ownerLabel: await ownerLabel(tx, link.recordType, link.recordId),
            status: DelayLinkStatus.SUGGESTED,
            suggested: true,
            evidenceSnapshot: (await evidenceSnapshot(tx, link.recordType, link.recordId)) ?? {},
            addedById: user.id,
          },
        });
      }

      await createAuditLog(
        {
          actorId: user.id,
          action: "DELAY_REPORTED",
          entityType: "DelayReport",
          entityId: delay.id,
          description: `Reported ${code}: ${data.estimatedDays}-day delay on ${task.name}.`,
          metadata: {
            projectId: task.projectId,
            taskId: task.id,
            causeType: data.causeType,
            estimatedDays: data.estimatedDays,
            linkedRecords: links.map((link) => link.key),
            siteIssueId: data.siteIssueId,
          },
        },
        tx
      );

      return { ...delay, linkCount: links.length };
    },
    { isolationLevel: "Serializable" }
  );
}

/* Site page list: own reports (worker) or own + supervised tasks (supervisor). */

export async function getMyDelayReports(): Promise<MyDelayReportItem[]> {
  const user = await requirePermission(Permission.SITE_ISSUE_REPORT);

  if (user.role !== Role.WORKER && user.role !== Role.SITE_SUPERVISOR) {
    return [];
  }

  const delays = await prisma.delayReport.findMany({
    where:
      user.role === Role.SITE_SUPERVISOR
        ? { OR: [{ reportedById: user.id }, { task: { supervisorId: user.id } }] }
        : { reportedById: user.id },
    select: {
      id: true,
      code: true,
      causeType: true,
      description: true,
      estimatedDays: true,
      status: true,
      createdAt: true,
      task: { select: { name: true } },
      project: { select: { name: true } },
      reportedBy: { select: { firstName: true, lastName: true } },
      _count: { select: { links: { where: { status: { not: DelayLinkStatus.REMOVED } } } } },
    },
    orderBy: { createdAt: "desc" },
    take: 100,
  });

  return delays.map((delay) => ({
    id: delay.id,
    code: delay.code,
    causeType: delay.causeType,
    description: delay.description,
    estimatedDays: delay.estimatedDays,
    status: delay.status,
    reportedAt: delay.createdAt.toISOString(),
    taskName: delay.task.name,
    projectName: delay.project.name,
    reportedByName: `${delay.reportedBy.firstName} ${delay.reportedBy.lastName}`,
    linkCount: delay._count.links,
  }));
}
