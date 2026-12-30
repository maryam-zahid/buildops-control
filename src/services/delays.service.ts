import "server-only";

import {
  DelayLinkStatus,
  DelayRecordType,
  DelayStatus,
  ProjectStatus,
  Role,
  SiteIssueStatus,
  TaskStatus,
} from "@/generated/prisma/enums";
import type { Prisma } from "@/generated/prisma/client";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { requireUser } from "@/lib/auth";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { requireProjectAccess } from "@/lib/project-access";
import { DomainError } from "@/lib/action-errors";
import { siteActivityError } from "@/lib/project-status-rules";
import { getStorage, presentFiles, validateOptionalPhotoFiles, type StoredFile } from "@/lib/file-storage";
import {
  correctiveActionError,
  delayCauseLabels,
  delayDecisionError,
  evidenceChanges,
  linkReviewError,
  nextDelayCode,
  overdueBlockedTasks,
  pickSuggestions,
  resolveDelayError,
  suggestDelayCauses,
  type CauseSuggestion,
  type DelayRecordTypeValue,
} from "@/lib/delay-rules";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";
import { computeProjectReadiness } from "@/services/readiness.service";
import { calculateDelayImpact } from "@/lib/delay-impact";
import {
  addDelayLinkSchema,
  correctiveActionSchema,
  decideDelaySchema,
  reportDelaySchema,
  resolveDelaySchema,
  reviewDelayLinkSchema,
} from "@/validations/delay.schema";

import type {
  DelayDetail,
  DelayLinkView,
  DelayListItem,
  ConfirmedDelaySummaryItem,
  DelayReportSuggestion,
  DelayImpactView,
  DelayReportOptions,
  LinkableRecord,
  MyDelayReportItem,
} from "@/types/delay.types";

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

/* Tasks the user may report on, with suggestions and open issues.
   SRS 6.9 permissions: "Worker apne task par report; Supervisor apne
   project mein report aur link; PM sab". So a worker reports on tasks
   assigned to them, and a site supervisor or project manager on any
   unfinished task of a project they are a member of. */

async function reportableTasks(user: { id: string; role: Role }, projectId?: string) {
  return prisma.task.findMany({
    where: {
      status: { not: TaskStatus.COMPLETED },
      ...(projectId ? { projectId } : {}),
      project: {
        status: { in: [ProjectStatus.ACTIVE, ProjectStatus.ON_HOLD] },
        members: { some: { userId: user.id } },
      },
      ...(user.role === Role.WORKER ? { assignments: { some: { workerId: user.id, unassignedAt: null } } } : {}),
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

const reporterRoles: Role[] = [Role.WORKER, Role.SITE_SUPERVISOR, Role.PROJECT_MANAGER];

/* Workers and supervisors report through their site-issue permission;
   the Project Manager through delay management. */
async function requireDelayReporter() {
  const user = await requireUser();

  if (!reporterRoles.includes(user.role)) {
    throw new DomainError("Delays are reported by workers, site supervisors and project managers.");
  }

  return requirePermission(user.role === Role.PROJECT_MANAGER ? Permission.DELAY_MANAGE : Permission.SITE_ISSUE_REPORT);
}

export async function getDelayReportOptions(projectId?: string): Promise<DelayReportOptions> {
  const current = await requireUser();

  if (!reporterRoles.includes(current.role)) {
    return { tasks: [] };
  }

  const user = await requireDelayReporter();
  const tasks = await reportableTasks(user, projectId);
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

async function storeDelayPhotos(files: File[], userId: string) {
  const storage = getStorage();
  const stored: StoredFile[] = [];

  try {
    for (const file of files) {
      stored.push(await storage.save(file, `delays/${userId}`));
    }
  } catch (error) {
    await Promise.all(stored.map((file) => storage.remove(file.storageKey)));
    throw error;
  }

  return stored;
}

export async function reportDelay(input: unknown, photoFiles: File[] = []) {
  const user = await requireDelayReporter();

  const data = reportDelaySchema.parse(input);
  const files = presentFiles(photoFiles);
  const photoError = validateOptionalPhotoFiles(files);

  if (photoError) {
    throw new DomainError(photoError, "photos");
  }

  // Suggestions are recalculated on the server: the form cannot invent links.
  const task = (await reportableTasks(user)).find((item) => item.id === data.taskId);

  if (!task) {
    throw new DomainError(
      user.role === Role.WORKER
        ? "Select one of your own unfinished tasks."
        : "Select an unfinished task of a project you are a member of.",
      "taskId"
    );
  }

  const offered = (await suggestionsFor(task.projectId, [task.id])).get(task.id) ?? [];
  const { picked, unknown } = pickSuggestions(offered, data.suggestionKeys);

  if (unknown.length > 0) {
    throw new DomainError("One of the selected causes is no longer valid. Reload the page and try again.", "suggestionKeys");
  }

  const stored = await storeDelayPhotos(files, user.id);

  try {
    return await prisma.$transaction(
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
            photos: { create: stored.map((file) => ({ ...file, uploadedById: user.id })) },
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
              photoCount: stored.length,
            },
          },
          tx
        );

        return { ...delay, linkCount: links.length };
      },
      { isolationLevel: "Serializable" }
    );
  } catch (error) {
    // Nothing was saved, so the uploaded files are removed again.
    await Promise.all(stored.map((file) => getStorage().remove(file.storageKey)));
    throw error;
  }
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

/* ========================================
   DELAY REPORTS (MODULE 9): PROJECT MANAGER REVIEW
   The PM confirms or removes cause links (removal needs a note), adds
   links to other project records, confirms or dismisses the delay,
   records a corrective action and resolves it. Every change is audited;
   nothing is deleted. Each link shows how its record changed since it
   was linked (evidence changes).
======================================== */

const delayListSelect = {
  id: true,
  code: true,
  taskId: true,
  causeType: true,
  description: true,
  estimatedDays: true,
  status: true,
  createdAt: true,
  task: { select: { name: true } },
  project: { select: { name: true } },
  reportedBy: { select: { firstName: true, lastName: true } },
  confirmedImpactDays: true,
  links: { select: { status: true } },
} satisfies Prisma.DelayReportSelect;

type DelayListRow = Prisma.DelayReportGetPayload<{ select: typeof delayListSelect }>;

const fullName = (user: { firstName: string; lastName: string } | null) =>
  user ? `${user.firstName} ${user.lastName}` : null;

function toDelayListItem(delay: DelayListRow): DelayListItem {
  const active = delay.links.filter((link) => link.status !== DelayLinkStatus.REMOVED);

  return {
    id: delay.id,
    code: delay.code,
    taskId: delay.taskId,
    causeType: delay.causeType,
    description: delay.description,
    estimatedDays: delay.estimatedDays,
    status: delay.status,
    reportedAt: delay.createdAt.toISOString(),
    taskName: delay.task.name,
    projectName: delay.project.name,
    reportedByName: fullName(delay.reportedBy) ?? "",
    linkCount: active.length,
    confirmedLinkCount: active.filter((link) => link.status === DelayLinkStatus.CONFIRMED).length,
    suggestedLinkCount: active.filter((link) => link.status === DelayLinkStatus.SUGGESTED).length,
    confirmedImpactDays: delay.confirmedImpactDays,
  };
}

async function canManageDelays(user: { role: Role }) {
  return user.role === Role.PROJECT_MANAGER && (await hasEffectivePermission(user.role, Permission.DELAY_MANAGE));
}

async function requireDelayManager(projectId: string) {
  const user = await requireProjectAccess(projectId, Permission.DELAY_MANAGE);

  if (user.role !== Role.PROJECT_MANAGER) {
    throw new DomainError("Only the Project Manager reviews delay reports.");
  }

  return user;
}

export async function getProjectDelays(projectId: string): Promise<DelayListItem[]> {
  await requireProjectAccess(projectId, Permission.DELAY_VIEW);

  const delays = await prisma.delayReport.findMany({
    where: { projectId },
    select: delayListSelect,
    orderBy: { createdAt: "desc" },
  });

  return delays.map(toDelayListItem);
}

function recordHref(projectId: string, recordType: DelayRecordTypeValue, recordId: string, taskId: string) {
  switch (recordType) {
    case "TASK":
      return `/dashboard/projects/${projectId}/tasks/${recordId}`;
    case "ASSIGNMENT":
      return `/dashboard/projects/${projectId}/tasks/${recordId}`;
    case "SITE_ISSUE":
      return `/dashboard/projects/${projectId}/reports#issue-${recordId}`;
    case "INSPECTION":
      return `/dashboard/projects/${projectId}/tasks/${taskId}#hold-point-inspection`;
  }
}

async function linkableRecords(projectId: string, delayedTaskId: string): Promise<LinkableRecord[]> {
  const [tasks, issues, inspections] = await Promise.all([
    prisma.task.findMany({
      where: { projectId, id: { not: delayedTaskId } },
      select: { id: true, name: true, status: true, progressPercent: true },
      orderBy: [{ earlyStart: "asc" }, { createdAt: "asc" }],
    }),
    prisma.siteIssue.findMany({
      where: { projectId },
      select: { id: true, code: true, description: true, status: true },
      orderBy: { createdAt: "desc" },
    }),
    prisma.inspection.findMany({
      where: { projectId, result: "FAIL" },
      select: { id: true, code: true, task: { select: { name: true } } },
      orderBy: { inspectedAt: "desc" },
    }),
  ]);

  return [
    { key: `ASSIGNMENT:${delayedTaskId}`, label: "Team of the delayed task (supervisor and workers)", group: "Team" as const },
    ...tasks.map((task) => ({ key: `TASK:${task.id}`, label: `${task.name} (${task.progressPercent}% verified)`, group: "Tasks" as const })),
    ...issues.map((issue) => ({ key: `SITE_ISSUE:${issue.id}`, label: `${issue.code} · ${issue.description.slice(0, 60)} (${issue.status.toLowerCase()})`, group: "Site issues" as const })),
    ...inspections.map((inspection) => ({ key: `INSPECTION:${inspection.id}`, label: `${inspection.code} failed · ${inspection.task.name}`, group: "Inspections" as const })),
  ];
}

export async function getDelayDetail(projectId: string, delayId: string): Promise<DelayDetail | null> {
  const user = await requireProjectAccess(projectId, Permission.DELAY_VIEW);

  const delay = await prisma.delayReport.findFirst({
    where: { id: delayId, projectId },
    select: {
      ...delayListSelect,
      siteIssue: { select: { code: true } },
      decidedBy: { select: { firstName: true, lastName: true } },
      decidedAt: true,
      decisionNote: true,
      correctiveAction: true,
      actionOwner: true,
      actionDueDate: true,
      resolvedBy: { select: { firstName: true, lastName: true } },
      resolvedAt: true,
      resolutionNote: true,
      photos: { select: { id: true, fileName: true }, orderBy: { createdAt: "asc" } },
      links: {
        select: {
          id: true,
          causeType: true,
          recordType: true,
          recordId: true,
          label: true,
          detail: true,
          ownerLabel: true,
          status: true,
          suggested: true,
          evidenceSnapshot: true,
          createdAt: true,
          addedBy: { select: { firstName: true, lastName: true } },
          reviewedBy: { select: { firstName: true, lastName: true } },
          reviewedAt: true,
          reviewNote: true,
        },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!delay) {
    return null;
  }

  const canManage = await canManageDelays(user);
  const canLink =
    canManage ||
    (user.role === Role.SITE_SUPERVISOR && (await hasEffectivePermission(user.role, Permission.SITE_ISSUE_REPORT)));

  const links: DelayLinkView[] = [];
  for (const link of delay.links) {
    const now = await evidenceSnapshot(prisma, link.recordType, link.recordId);
    links.push({
      id: link.id,
      causeType: link.causeType,
      recordType: link.recordType,
      recordId: link.recordId,
      label: link.label,
      detail: link.detail,
      ownerLabel: link.ownerLabel,
      status: link.status,
      suggested: link.suggested,
      addedByName: fullName(link.addedBy) ?? "",
      addedAt: link.createdAt.toISOString(),
      reviewedByName: fullName(link.reviewedBy),
      reviewedAt: link.reviewedAt?.toISOString() ?? null,
      reviewNote: link.reviewNote,
      changes: evidenceChanges((link.evidenceSnapshot ?? {}) as Record<string, unknown>, now),
      href: recordHref(projectId, link.recordType, link.recordId, delay.taskId),
    });
  }

  return {
    ...toDelayListItem(delay),
    siteIssueCode: delay.siteIssue?.code ?? null,
    decidedByName: fullName(delay.decidedBy),
    decidedAt: delay.decidedAt?.toISOString() ?? null,
    decisionNote: delay.decisionNote,
    correctiveAction: delay.correctiveAction,
    actionOwner: delay.actionOwner,
    actionDueDate: delay.actionDueDate?.toISOString() ?? null,
    resolvedByName: fullName(delay.resolvedBy),
    resolvedAt: delay.resolvedAt?.toISOString() ?? null,
    resolutionNote: delay.resolutionNote,
    photos: delay.photos,
    links,
    canManage,
    canLink,
    linkableRecords: canLink ? await linkableRecords(projectId, delay.taskId) : [],
  };
}

async function loadDelayForReview(tx: Prisma.TransactionClient, projectId: string, delayId: string) {
  const delay = await tx.delayReport.findFirst({
    where: { id: delayId, projectId },
    select: { id: true, code: true, status: true, taskId: true, estimatedDays: true, links: { select: { id: true, status: true } } },
  });

  if (!delay) {
    throw new DomainError("Delay report not found.");
  }

  return {
    ...delay,
    confirmedLinkCount: delay.links.filter((link) => link.status === DelayLinkStatus.CONFIRMED).length,
  };
}

export async function reviewDelayLink(projectId: string, input: unknown) {
  const user = await requireDelayManager(projectId);
  const data = reviewDelayLinkSchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const link = await tx.delayCauseLink.findFirst({
        where: { id: data.linkId, delay: { projectId } },
        select: { id: true, label: true, status: true, delayId: true },
      });

      if (!link) {
        throw new DomainError("Link not found.");
      }

      const delay = await loadDelayForReview(tx, projectId, link.delayId);
      const error = linkReviewError(delay.status, link.status, data.decision, data.note, delay.confirmedLinkCount);

      if (error) {
        throw new DomainError(error, data.decision === "REMOVE" ? "note" : undefined);
      }

      const status = data.decision === "CONFIRM" ? DelayLinkStatus.CONFIRMED : DelayLinkStatus.REMOVED;

      await tx.delayCauseLink.update({
        where: { id: link.id },
        data: { status, reviewedById: user.id, reviewedAt: new Date(), reviewNote: data.note },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: data.decision === "CONFIRM" ? "DELAY_LINK_CONFIRMED" : "DELAY_LINK_REMOVED",
          entityType: "DelayReport",
          entityId: delay.id,
          description: `${data.decision === "CONFIRM" ? "Confirmed" : "Removed"} cause ${link.label} on ${delay.code}.`,
          metadata: { projectId, linkId: link.id, previousStatus: link.status, newStatus: status, note: data.note },
        },
        tx
      );

      return { status };
    },
    { isolationLevel: "Serializable" }
  );
}

/* SRS 6.9: "reporter ya Supervisor suggested records select karta hai;
   PM baad mein mazeed link kar sakta hai" and "Supervisor apne project
   mein report aur link". A link added by the Project Manager is
   confirmed at once; one added by a site supervisor waits as a
   suggestion for the Project Manager's review. */

async function requireDelayLinker(projectId: string) {
  const user = await requireProjectAccess(projectId, Permission.DELAY_VIEW);

  if (user.role === Role.PROJECT_MANAGER) {
    return { user: await requireDelayManager(projectId), confirms: true };
  }

  if (user.role === Role.SITE_SUPERVISOR && (await hasEffectivePermission(user.role, Permission.SITE_ISSUE_REPORT))) {
    return { user, confirms: false };
  }

  throw new DomainError("Only the site supervisor or the Project Manager can link records to a delay.");
}

export async function addDelayLink(projectId: string, input: unknown) {
  const { user, confirms } = await requireDelayLinker(projectId);
  const data = addDelayLinkSchema.parse(input);
  const [recordType, recordId] = data.recordKey.split(/:(.+)/) as [DelayRecordTypeValue, string];

  return prisma.$transaction(
    async (tx) => {
      const delay = await loadDelayForReview(tx, projectId, data.delayId);

      if (delay.status === "DISMISSED" || delay.status === "RESOLVED") {
        throw new DomainError("This delay is closed, so its links can no longer change.");
      }

      // The record must belong to this project (SRS: links only to the same project).
      const label = await projectRecordLabel(tx, projectId, recordType, recordId, delay.taskId);

      if (!label) {
        throw new DomainError("Select a record from this project.", "recordKey");
      }

      const existing = await tx.delayCauseLink.findUnique({
        where: { delayId_recordType_recordId: { delayId: delay.id, recordType, recordId } },
        select: { id: true },
      });

      if (existing) {
        throw new DomainError("This record is already linked to the delay.", "recordKey");
      }

      const link = await tx.delayCauseLink.create({
        data: {
          delayId: delay.id,
          causeType: data.causeType,
          recordType,
          recordId,
          label: label.label,
          detail: label.detail,
          ownerLabel: await ownerLabel(tx, recordType, recordId),
          // Added by the reviewer, so it is confirmed straight away; a
          // supervisor's link waits for the Project Manager.
          status: confirms ? DelayLinkStatus.CONFIRMED : DelayLinkStatus.SUGGESTED,
          suggested: false,
          evidenceSnapshot: (await evidenceSnapshot(tx, recordType, recordId)) ?? {},
          addedById: user.id,
          ...(confirms ? { reviewedById: user.id, reviewedAt: new Date() } : {}),
        },
        select: { id: true, status: true },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "DELAY_LINK_ADDED",
          entityType: "DelayReport",
          entityId: delay.id,
          description: `Linked ${label.label} to ${delay.code}${confirms ? "" : " for the Project Manager's review"}.`,
          metadata: { projectId, linkId: link.id, recordType, recordId, causeType: data.causeType, status: link.status },
        },
        tx
      );

      return link;
    },
    { isolationLevel: "Serializable" }
  );
}

async function projectRecordLabel(
  tx: Prisma.TransactionClient,
  projectId: string,
  recordType: DelayRecordTypeValue,
  recordId: string,
  delayedTaskId: string
): Promise<{ label: string; detail: string } | null> {
  switch (recordType) {
    case "TASK": {
      if (recordId === delayedTaskId) return null;
      const task = await tx.task.findFirst({ where: { id: recordId, projectId }, select: { name: true, progressPercent: true } });
      return task ? { label: task.name, detail: `${task.progressPercent}% verified when linked` } : null;
    }
    case "ASSIGNMENT": {
      if (recordId !== delayedTaskId) return null;
      return { label: "Task team", detail: "Supervisor and workers of the delayed task" };
    }
    case "SITE_ISSUE": {
      const issue = await tx.siteIssue.findFirst({ where: { id: recordId, projectId }, select: { code: true, description: true } });
      return issue ? { label: issue.code, detail: issue.description } : null;
    }
    case "INSPECTION": {
      const inspection = await tx.inspection.findFirst({ where: { id: recordId, projectId }, select: { code: true, result: true } });
      return inspection ? { label: inspection.code, detail: `Hold-point inspection ${inspection.result.toLowerCase()}` } : null;
    }
  }
}

export async function decideDelay(projectId: string, input: unknown) {
  const user = await requireDelayManager(projectId);
  const data = decideDelaySchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const delay = await loadDelayForReview(tx, projectId, data.delayId);
      const error = delayDecisionError(delay.status, data.decision, delay.confirmedLinkCount, data.note);

      if (error) {
        throw new DomainError(error, data.decision === "DISMISS" ? "note" : undefined);
      }

      const status = data.decision === "CONFIRM" ? DelayStatus.CONFIRMED : DelayStatus.DISMISSED;

      // Record the schedule impact on the plan as it is at confirmation.
      const impact =
        data.decision === "CONFIRM" ? await impactOnPlan(tx, projectId, delay.taskId, delay.estimatedDays) : null;

      await tx.delayReport.update({
        where: { id: delay.id },
        data: {
          status,
          decidedById: user.id,
          decidedAt: new Date(),
          decisionNote: data.note,
          confirmedTaskFloat: impact?.taskFloat ?? null,
          confirmedImpactDays: impact?.projectImpactDays ?? null,
          confirmedAffectedCount: impact ? impact.affected.filter((task) => task.startShiftDays > 0).length : null,
        },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: data.decision === "CONFIRM" ? "DELAY_CONFIRMED" : "DELAY_DISMISSED",
          entityType: "DelayReport",
          entityId: delay.id,
          description: `${data.decision === "CONFIRM" ? "Confirmed" : "Dismissed"} ${delay.code}.`,
          metadata: {
            projectId,
            confirmedLinks: delay.confirmedLinkCount,
            note: data.note,
            projectImpactDays: impact?.projectImpactDays,
            taskFloat: impact?.taskFloat,
          },
        },
        tx
      );

      return { status };
    },
    { isolationLevel: "Serializable" }
  );
}

export async function saveCorrectiveAction(projectId: string, input: unknown) {
  const user = await requireDelayManager(projectId);
  const data = correctiveActionSchema.parse(input);

  return prisma.$transaction(async (tx) => {
    const delay = await loadDelayForReview(tx, projectId, data.delayId);
    const error = correctiveActionError(delay.status);

    if (error) {
      throw new DomainError(error);
    }

    await tx.delayReport.update({
      where: { id: delay.id },
      data: { correctiveAction: data.correctiveAction, actionOwner: data.actionOwner, actionDueDate: data.actionDueDate },
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "DELAY_ACTION_SAVED",
        entityType: "DelayReport",
        entityId: delay.id,
        description: `Saved the corrective action for ${delay.code}.`,
        metadata: { projectId, correctiveAction: data.correctiveAction, actionOwner: data.actionOwner, actionDueDate: data.actionDueDate },
      },
      tx
    );

    return { saved: true };
  });
}

export async function resolveDelay(projectId: string, input: unknown) {
  const user = await requireDelayManager(projectId);
  const data = resolveDelaySchema.parse(input);

  return prisma.$transaction(
    async (tx) => {
      const delay = await loadDelayForReview(tx, projectId, data.delayId);
      const error = resolveDelayError(delay.status, data.note);

      if (error) {
        throw new DomainError(error, "note");
      }

      await tx.delayReport.update({
        where: { id: delay.id },
        data: { status: DelayStatus.RESOLVED, resolvedById: user.id, resolvedAt: new Date(), resolutionNote: data.note },
      });

      await createAuditLog(
        {
          actorId: user.id,
          action: "DELAY_RESOLVED",
          entityType: "DelayReport",
          entityId: delay.id,
          description: `Resolved ${delay.code}.`,
          metadata: { projectId, note: data.note },
        },
        tx
      );

      return { status: DelayStatus.RESOLVED };
    },
    { isolationLevel: "Serializable" }
  );
}

/* ========================================
   SCHEDULE IMPACT (MODULE 9)
   CPM is re-run with the delayed task extended by the delay days.
   Float absorbs part or all of the delay; the rest moves successors
   and the project finish.
======================================== */

async function impactOnPlan(client: Client, projectId: string, taskId: string, delayDays: number) {
  const [tasks, dependencies] = await Promise.all([
    client.task.findMany({ where: { projectId }, select: { id: true, durationDays: true } }),
    client.taskDependency.findMany({ where: { successor: { projectId } }, select: { predecessorId: true, successorId: true } }),
  ]);

  return calculateDelayImpact(tasks, dependencies, taskId, delayDays);
}

export async function getDelayImpact(projectId: string, delayId: string): Promise<DelayImpactView | null> {
  await requireProjectAccess(projectId, Permission.DELAY_VIEW);

  const delay = await prisma.delayReport.findFirst({
    where: { id: delayId, projectId },
    select: {
      taskId: true,
      estimatedDays: true,
      status: true,
      confirmedTaskFloat: true,
      confirmedImpactDays: true,
      confirmedAffectedCount: true,
    },
  });

  if (!delay) {
    return null;
  }

  const impact = await impactOnPlan(prisma, projectId, delay.taskId, delay.estimatedDays);

  if (!impact) {
    return null;
  }

  const names = new Map(
    (await prisma.task.findMany({ where: { projectId }, select: { id: true, name: true } })).map((task) => [task.id, task.name])
  );

  return {
    ...impact,
    affected: impact.affected.map((task) => ({
      id: task.id,
      name: names.get(task.id) ?? "Task",
      startShiftDays: task.startShiftDays,
      floatBefore: task.floatBefore,
      floatAfter: task.floatAfter,
      becomesCritical: task.becomesCritical,
    })),
    confirmed:
      delay.status === DelayStatus.CONFIRMED || delay.status === DelayStatus.RESOLVED
        ? { taskFloat: delay.confirmedTaskFloat, impactDays: delay.confirmedImpactDays, affectedCount: delay.confirmedAffectedCount }
        : null,
  };
}

/* Progress page (PM, client and others with progress access):
   confirmed and resolved delays only, without links or owners. */

export async function getConfirmedDelaySummary(projectId: string): Promise<ConfirmedDelaySummaryItem[]> {
  await requireProjectAccess(projectId, Permission.PROGRESS_VIEW);

  const delays = await prisma.delayReport.findMany({
    where: { projectId, status: { in: [DelayStatus.CONFIRMED, DelayStatus.RESOLVED] } },
    select: {
      id: true,
      code: true,
      causeType: true,
      estimatedDays: true,
      status: true,
      decidedAt: true,
      resolvedAt: true,
      confirmedImpactDays: true,
      task: { select: { name: true } },
    },
    orderBy: { decidedAt: "desc" },
  });

  return delays.map((delay) => ({
    id: delay.id,
    code: delay.code,
    taskName: delay.task.name,
    causeLabel: delayCauseLabels[delay.causeType],
    estimatedDays: delay.estimatedDays,
    projectImpactDays: delay.confirmedImpactDays,
    status: delay.status === DelayStatus.RESOLVED ? "RESOLVED" : "CONFIRMED",
    confirmedAt: delay.decidedAt?.toISOString() ?? null,
    resolvedAt: delay.resolvedAt?.toISOString() ?? null,
  }));
}

/* Readiness → Delay: blocked tasks past their planned start with no open
   delay, offered to the Project Manager as delay reports to create. */

export async function getDelayReportSuggestions(projectId: string): Promise<DelayReportSuggestion[]> {
  await requireDelayManager(projectId);

  const [{ today, rows }, open] = await Promise.all([
    computeProjectReadiness(projectId),
    prisma.delayReport.findMany({
      where: { projectId, status: { in: [DelayStatus.REPORTED, DelayStatus.CONFIRMED] } },
      select: { taskId: true },
    }),
  ]);

  return overdueBlockedTasks(rows, today, new Set(open.map((delay) => delay.taskId))).map((row) => ({
    taskId: row.taskId,
    taskName: row.taskName,
    plannedStart: row.plannedStart!,
    summary: row.readiness.summary,
  }));
}
