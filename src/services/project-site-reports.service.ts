import "server-only";

import { prisma } from "@/lib/prisma";
import { requireProjectAccess } from "@/lib/project-access";

import { Permission } from "@/constants/permissions";

import {
  reportSelect,
  toProgressReportItem,
} from "@/services/progress-reports.service";

import type {
  DailySiteReportItem,
  ProgressReportItem,
} from "@/types/progress.types";

/* ========================================
   PROJECT SITE REPORTS (READ-ONLY MONITORING)
   Administrator and Project Manager oversight of site records:
   worker progress reports with evidence, verification results,
   supervisor feedback, delay reasons and daily site reports.
   No submit or verify operations here.
======================================== */

export async function getProjectSiteReports(projectId: string): Promise<{
  progressReports: ProgressReportItem[];
  dailyReports: DailySiteReportItem[];
}> {
  await requireProjectAccess(projectId, Permission.SITE_REPORT_VIEW);

  const [reports, dailyReports] = await Promise.all([
    prisma.progressReport.findMany({
      where: { task: { projectId } },
      select: reportSelect,
      orderBy: { createdAt: "desc" },
      take: 200,
    }),

    prisma.dailySiteReport.findMany({
      where: { projectId },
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
        supervisor: { select: { firstName: true, lastName: true } },
      },
      orderBy: { reportDate: "desc" },
      take: 100,
    }),
  ]);

  return {
    progressReports: reports.map(toProgressReportItem),
    dailyReports: dailyReports.map((report) => ({
      id: report.id,
      projectId: report.projectId,
      projectName: report.project.name,
      supervisorName: `${report.supervisor.firstName} ${report.supervisor.lastName}`,
      reportDate: report.reportDate.toISOString(),
      manpowerCount: report.manpowerCount,
      materialNote: report.materialNote,
      equipmentNote: report.equipmentNote,
      issues: report.issues,
      workPerformed: report.workPerformed,
      weather: report.weather,
      remarks: report.remarks,
      updatedAt: report.updatedAt.toISOString(),
    })),
  };
}
