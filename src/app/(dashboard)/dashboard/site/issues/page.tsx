import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getMyTasks } from "@/services/progress-reports.service";
import { getSupervisedTasks } from "@/services/verification.service";
import { getMySiteIssues } from "@/services/site-issues.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import IssueReports from "@/components/site/issue-reports";
import RoleNotice from "@/components/site/role-notice";

import type { IssueTaskOption } from "@/types/site-issue.types";

/* S5 (Site Supervisor) and W4 (Worker): site issue reports (LIVE).
   Issues are saved in the SiteIssue table; the PM sees them on the
   project's Site Reports page. */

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

  const issuesPromise = getMySiteIssues();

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
            ? "Report delays, equipment breakdowns and shortages on the tasks you supervise, and resolve them when fixed."
            : "Tell your supervisor about a problem on your task."
        }
      />

      <IssueReports
        issues={await issuesPromise}
        tasks={tasks}
        listTitle={isSupervisor ? "Issues on Your Tasks" : "My Reported Issues"}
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
