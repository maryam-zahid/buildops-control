import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getMyTasks } from "@/services/progress-reports.service";
import { getMyTaskReadinessBadges } from "@/services/readiness.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import RoleNotice from "@/components/site/role-notice";
import SiteTaskList from "@/components/site/site-task-list";

async function MyTasksContent() {
  const user = await requirePagePermission(Permission.PROGRESS_SUBMIT);

  if (user.role !== Role.WORKER) {
    return (
      <>
        <PageHeader title="My Tasks" description="Tasks assigned to you for site work." />
        <RoleNotice
          title="Site progress is submitted by workers"
          description="Only workers assigned to a task can submit progress. Administrators can review tasks and audit records but cannot submit or verify site progress."
        />
      </>
    );
  }

  const [tasks, readiness] = await Promise.all([getMyTasks(), getMyTaskReadinessBadges()]);

  const open = tasks.filter((task) => task.status !== "COMPLETED");

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="My Tasks"
        description="Submit progress with photos. Your supervisor verifies it before it counts."
      />

      <StatGrid
        label="My task statistics"
        statistics={[
          { label: "Open Tasks", value: open.length, description: "Assigned and not completed" },
          {
            label: "Awaiting Review",
            value: tasks.reduce((sum, task) => sum + task.pendingReports, 0),
            description: "Reports waiting for your supervisor",
          },
          {
            label: "Completed",
            value: tasks.length - open.length,
            description: "Fully verified tasks",
            tone: "success",
          },
        ]}
      />

      {tasks.length === 0 ? (
        <EmptyState
          title="No tasks assigned"
          description="When a supervisor or project manager assigns you to a task, it appears here."
        />
      ) : (
        <SiteTaskList
          tasks={tasks}
          readiness={readiness}
          action={(task) =>
            task.status === "COMPLETED" || task.status === "AWAITING_INSPECTION"
              ? null
              : { href: `/dashboard/site/my-tasks/${task.id}/submit`, label: "Submit Progress" }
          }
        />
      )}
    </div>
  );
}

export default function MyTasksPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading your tasks..." />}>
          <MyTasksContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
