import "server-only";

import type { Prisma } from "@/generated/prisma/client";

import { siteActivityError } from "@/lib/project-status-rules";
import { createAuditLog } from "@/services/audit.service";

/* ========================================
   EQUIPMENT BREAKDOWN <-> SITE ISSUE
   Transaction helpers shared by the site issue and equipment services.
   - On site: a supervisor or worker reports an Equipment breakdown issue
     and picks a machine allocated to the task -> the machine goes under
     repair and the register history points to the issue.
   - In the store: the Procurement Officer records a breakdown -> every
     task that has the machine booked gets an Equipment breakdown issue,
     so the task readiness shows the warning.
======================================== */

type Tx = Prisma.TransactionClient;

export async function nextSiteIssueCode(tx: Tx, projectId: string) {
  const count = await tx.siteIssue.count({ where: { projectId } });

  return `ISS-${String(count + 1).padStart(4, "0")}`;
}

/* Put a machine under repair from a site issue (no-op if it already is). */
export async function breakdownFromSiteIssue(
  tx: Tx,
  input: {
    equipment: { id: string; code: string; name: string; status: string };
    issue: { id: string; code: string };
    taskName: string;
    description: string;
    userId: string;
  }
) {
  if (input.equipment.status === "UNDER_REPAIR") {
    return false;
  }

  await tx.equipment.update({ where: { id: input.equipment.id }, data: { status: "UNDER_REPAIR" } });
  await tx.equipmentEvent.create({
    data: {
      equipmentId: input.equipment.id,
      type: "BREAKDOWN",
      note: `Reported on site in ${input.issue.code} (${input.taskName}): ${input.description}`,
      recordedById: input.userId,
      siteIssueId: input.issue.id,
    },
  });

  await createAuditLog(
    {
      actorId: input.userId,
      action: "EQUIPMENT_BREAKDOWN",
      entityType: "Equipment",
      entityId: input.equipment.id,
      description: `${input.equipment.code} ${input.equipment.name} put under repair by site issue ${input.issue.code}.`,
      metadata: { siteIssueId: input.issue.id, previousStatus: input.equipment.status },
    },
    tx
  );

  return true;
}

/* Raise an Equipment breakdown site issue on every task that has the machine booked. */
export async function siteIssuesForBookedTasks(
  tx: Tx,
  input: { equipment: { id: string; code: string; name: string }; note: string; userId: string }
) {
  const bookings = await tx.equipmentAllocation.findMany({
    where: { equipmentId: input.equipment.id, releasedAt: null, task: { status: { not: "COMPLETED" } } },
    select: { task: { select: { id: true, name: true, projectId: true, project: { select: { status: true } } } } },
    orderBy: { fromDate: "asc" },
  });

  const raised: { code: string; taskName: string }[] = [];

  for (const { task } of bookings) {
    if (siteActivityError(task.project.status, "REPORT_ISSUE")) {
      continue;
    }

    const code = await nextSiteIssueCode(tx, task.projectId);
    const issue = await tx.siteIssue.create({
      data: {
        projectId: task.projectId,
        code,
        taskId: task.id,
        type: "EQUIPMENT_BREAKDOWN",
        description: `${input.equipment.code} ${input.equipment.name} broke down (recorded by procurement): ${input.note}`,
        equipmentName: `${input.equipment.code} ${input.equipment.name}`,
        equipmentId: input.equipment.id,
        reportedById: input.userId,
      },
      select: { id: true, code: true },
    });

    await createAuditLog(
      {
        actorId: input.userId,
        action: "SITE_ISSUE_REPORTED",
        entityType: "SiteIssue",
        entityId: issue.id,
        description: `Raised ${issue.code} (equipment breakdown) on ${task.name} for ${input.equipment.code}.`,
        metadata: { projectId: task.projectId, taskId: task.id, type: "EQUIPMENT_BREAKDOWN", equipmentId: input.equipment.id },
      },
      tx
    );

    raised.push({ code: issue.code, taskName: task.name });
  }

  return raised;
}
