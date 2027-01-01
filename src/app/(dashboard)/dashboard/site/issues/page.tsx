import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getMyTasks } from "@/services/progress-reports.service";
import { getSupervisedTasks } from "@/services/verification.service";
import { getMySiteIssues } from "@/services/site-issues.service";
import { getDelayReportOptions, getMyDelayReports } from "@/services/delays.service";
import { getAllocatedEquipmentForTasks } from "@/services/equipment.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import IssueReports from "@/components/site/issue-reports";
import RoleNotice from "@/components/site/role-notice";
import { DelayReportForm, MyDelayReports } from "@/components/delays/delay-report-form";

import type { IssueTaskOption } from "@/types/site-issue.types";

/* S5 (Site Supervisor) and W4 (Worker): site issue and delay reports (LIVE).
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
  const delayOptionsPromise = getDelayReportOptions();
  const delaysPromise = getMyDelayReports();

  const taskRows: IssueTaskOption[] = isSupervisor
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
  const equipmentByTask = await getAllocatedEquipmentForTasks(taskRows.map((task) => task.id));
  const tasks = taskRows.map((task) => ({ ...task, equipment: equipmentByTask.get(task.id) ?? [] }));

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Issue and Delay Reports"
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

      <DelayReportForm tasks={(await delayOptionsPromise).tasks} />
      <MyDelayReports delays={await delaysPromise} />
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
