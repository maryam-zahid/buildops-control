import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getSupervisedTasks } from "@/services/verification.service";
import { getMyTaskReadinessBadges } from "@/services/readiness.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import RoleNotice from "@/components/site/role-notice";
import SiteTaskList from "@/components/site/site-task-list";

async function SupervisedTasksContent() {
  const user = await requirePagePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    return (
      <>
        <PageHeader title="Supervised Tasks" description="Tasks you supervise on site." />
        <RoleNotice
          title="Supervision is done by site supervisors"
          description="Only the site supervisor assigned to a task distributes work and verifies progress. Administrators cannot verify site progress."
        />
      </>
    );
  }

  const [tasks, readiness] = await Promise.all([getSupervisedTasks(), getMyTaskReadinessBadges()]);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Supervised Tasks"
        description="Distribute work to workers and keep an eye on verified progress."
      />

      <StatGrid
        label="Supervision statistics"
        statistics={[
          {
            label: "Open Tasks",
            value: tasks.filter((task) => task.status !== "COMPLETED").length,
            description: "Not yet completed",
          },
          {
            label: "Awaiting Review",
            value: tasks.reduce((sum, task) => sum + task.pendingReports, 0),
            description: "Reports in your queue",
            tone: "warning",
          },
          {
            label: "Awaiting Inspection",
            value: tasks.filter((task) => task.status === "AWAITING_INSPECTION").length,
            description: "100% verified; record PASS or FAIL",
            tone: "warning",
          },
          {
            label: "Without Workers",
            value: tasks.filter((task) => task.activeWorkers === 0 && task.status !== "COMPLETED").length,
            description: "Open tasks nobody is assigned to",
            tone: "danger",
          },
        ]}
      />

      {tasks.length === 0 ? (
        <EmptyState
          title="No supervised tasks"
          description="Tasks appear here when a project manager makes you their site supervisor."
        />
      ) : (
        <SiteTaskList
          tasks={tasks}
          readiness={readiness}
          action={(task) =>
            task.status === "AWAITING_INSPECTION"
              ? {
                  href: `/dashboard/projects/${task.projectId}/tasks/${task.id}#hold-point-inspection`,
                  label: "Record Inspection",
                }
              : {
                  href: `/dashboard/projects/${task.projectId}/tasks/${task.id}`,
                  label: "Manage Task",
                }
          }
        />
      )}
    </div>
  );
}

export default function SupervisedTasksPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading supervised tasks..." />}>
          <SupervisedTasksContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
