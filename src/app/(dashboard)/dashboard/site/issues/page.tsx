import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getMyTasks } from "@/services/progress-reports.service";
import { getSupervisedTasks } from "@/services/verification.service";
import { getDemoSiteIssues } from "@/demo/site-issues";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import IssueReports from "@/components/site/issue-reports";
import RoleNotice from "@/components/site/role-notice";

import type { IssueTaskOption } from "@/types/site-issue.types";

/* S5 (Site Supervisor) and W4 (Worker): site issue and delay reports.
   The task list is real; issues are demo data until SiteIssue exists. */

async function IssueReportsContent() {
  const user = await requirePagePermission(Permission.SITE_ISSUE_REPORT);

  const isSupervisor = user.role === Role.SITE_SUPERVISOR;
  const isWorker = user.role === Role.WORKER;

  if (!isSupervisor && !isWorker) {
    return (
      <>
        <PageHeader title="Issue Reports" description="Site problems reported by supervisors and workers." />
        <RoleNotice
          title="Issues are reported from site"
          description="Site supervisors and workers report issues on their own tasks. Administrators review site records from each project's Site Reports page."
        />
      </>
    );
  }

  const tasks: IssueTaskOption[] = isSupervisor
    ? (await getSupervisedTasks()).map((task) => ({
        id: task.id,
        name: task.name,
        projectName: task.projectName,
      }))
    : (await getMyTasks()).map((task) => ({
        id: task.id,
        name: task.name,
        projectName: task.projectName,
      }));

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Issue Reports"
        description={
          isSupervisor
            ? "Report delays, equipment breakdowns and shortages that affect the tasks you supervise."
            : "Tell your supervisor about a problem on your task."
        }
      />

      <DemoDataNotice message="Demo data. Your task list is real, but reported issues are not saved or sent yet." />

      <IssueReports
        initialIssues={getDemoSiteIssues()}
        tasks={tasks}
        reporterName={`${user.firstName} ${user.lastName}`}
        canReportDelays={isSupervisor}
      />
    </div>
  );
}

export default function IssueReportsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading issue reports..." />}>
          <IssueReportsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
