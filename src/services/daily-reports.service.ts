import "server-only";

import { ProjectStatus, Role } from "@/generated/prisma/enums";

import { prisma } from "@/lib/prisma";
import { requirePermission } from "@/lib/permissions";
import { DomainError } from "@/lib/action-errors";
import { hasProjectAccess } from "@/lib/project-access";
import { siteActivityError } from "@/lib/project-status-rules";

import { Permission } from "@/constants/permissions";

import { createAuditLog } from "@/services/audit.service";

import { dailyReportSchema } from "@/validations/progress.schema";

import type { DailySiteReportItem } from "@/types/progress.types";

/* ========================================
   DAILY SITE REPORTS (SITE SUPERVISOR)
   One report per supervisor, project and date; saving again updates it.
======================================== */

export async function getDailyReports() {
  const user = await requirePermission(Permission.DAILY_REPORT_MANAGE);

  const [reports, projects] = await Promise.all([
    prisma.dailySiteReport.findMany({
      where: { supervisorId: user.id },
      select: {
        id: true,
        projectId: true,
        reportDate: true,
        manpowerCount: true,
        materialNote: true,
        equipmentNote: true,
        issues: true,
        workPerformed: true,
        weather: true,
        remarks: true,
        updatedAt: true,
        project: { select: { name: true } },
      },
      orderBy: { reportDate: "desc" },
      take: 100,
    }),

    user.role === Role.SITE_SUPERVISOR
      ? prisma.project.findMany({
          // Daily reports are saved for active projects only.
          where: {
            members: { some: { userId: user.id } },
            status: ProjectStatus.ACTIVE,
          },
          select: { id: true, name: true },
          orderBy: { name: "asc" },
        })
      : Promise.resolve([]),
  ]);

  const items: DailySiteReportItem[] = reports.map((report) => ({
    id: report.id,
    projectId: report.projectId,
    projectName: report.project.name,
    reportDate: report.reportDate.toISOString(),
    manpowerCount: report.manpowerCount,
    materialNote: report.materialNote,
    equipmentNote: report.equipmentNote,
    issues: report.issues,
    workPerformed: report.workPerformed,
    weather: report.weather,
    remarks: report.remarks,
    updatedAt: report.updatedAt.toISOString(),
  }));

  return { reports: items, projects, canSubmit: user.role === Role.SITE_SUPERVISOR };
}

export async function saveDailyReport(input: unknown) {
  const user = await requirePermission(Permission.DAILY_REPORT_MANAGE);

  if (user.role !== Role.SITE_SUPERVISOR) {
    throw new DomainError("Only site supervisors submit daily site reports.");
  }

  const data = dailyReportSchema.parse(input);

  if (!(await hasProjectAccess(user, data.projectId))) {
    throw new DomainError("Select one of your projects.", "projectId");
  }

  const project = await prisma.project.findUniqueOrThrow({
    where: { id: data.projectId },
    select: { status: true },
  });

  const statusError = siteActivityError(project.status, "DAILY_REPORT");

  if (statusError) {
    throw new DomainError(statusError, "projectId");
  }

  return prisma.$transaction(async (tx) => {
    const key = {
      projectId: data.projectId,
      supervisorId: user.id,
      reportDate: data.reportDate,
    };

    const existing = await tx.dailySiteReport.findUnique({
      where: { projectId_supervisorId_reportDate: key },
      select: { id: true },
    });

    const fields = {
      manpowerCount: data.manpowerCount,
      materialNote: data.materialNote,
      equipmentNote: data.equipmentNote,
      issues: data.issues,
      workPerformed: data.workPerformed,
      weather: data.weather,
      remarks: data.remarks,
    };

    const report = await tx.dailySiteReport.upsert({
      where: { projectId_supervisorId_reportDate: key },
      create: { ...key, ...fields },
      update: fields,
    });

    await createAuditLog(
      {
        actorId: user.id,
        action: "DAILY_REPORT_SAVED",
        entityType: "DailySiteReport",
        entityId: report.id,
        description: `${existing ? "Updated" : "Submitted"} the daily site report for ${data.reportDate.toISOString().slice(0, 10)}.`,
        metadata: {
          projectId: data.projectId,
          manpowerCount: data.manpowerCount,
          updated: Boolean(existing),
        },
      },
      tx
    );

    return { updated: Boolean(existing) };
  });
}
