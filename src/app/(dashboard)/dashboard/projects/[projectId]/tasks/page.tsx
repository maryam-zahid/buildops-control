import { Suspense } from "react";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import { getProjectPlan } from "@/services/tasks.service";
import { getTaskListReadiness } from "@/services/readiness.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import PhaseForm from "@/components/tasks/phase-form";
import TaskPlan from "@/components/tasks/task-plan";

type TasksPageProps = {
  params: Promise<{ projectId: string }>;
};

async function TasksContent({ params }: TasksPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, Permission.TASK_VIEW);

  const [phases, permissions, readiness] = await Promise.all([
    getProjectPlan(projectId),
    getEffectivePermissions(user.role),
    getTaskListReadiness(projectId),
  ]);

  const canManage = permissions.includes(Permission.TASK_MANAGE);
  const tasks = phases.flatMap((phase) => phase.tasks);
  const duration = Math.max(0, ...tasks.map((task) => task.earlyFinish ?? 0));

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Work Breakdown and Tasks"
        description="Phases and tasks with Finish-to-Start dependencies. Dates are calculated with the Critical Path Method."
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
        actions={
          <>
            <LinkButton href={`/dashboard/projects/${projectId}/schedule`} variant="secondary">
              View Gantt Chart
            </LinkButton>
            {canManage && phases.length > 0 && (
              <LinkButton href={`/dashboard/projects/${projectId}/tasks/create`}>
                Create Task
              </LinkButton>
            )}
          </>
        }
      />

      <StatGrid
        label="Plan statistics"
        statistics={[
          { label: "Phases", value: phases.length, description: "Work breakdown phases" },
          { label: "Tasks", value: tasks.length, description: "Planned construction tasks" },
          {
            label: "Critical Tasks",
            value: tasks.filter((task) => task.isCritical).length,
            description: "Zero float: any delay delays the project",
            tone: "danger",
          },
          { label: "Planned Duration", value: duration, description: "Days from project start (CPM)" },
        ]}
      />

      {canManage && <PhaseForm projectId={projectId} />}

      <TaskPlan projectId={projectId} phases={phases} readiness={readiness} />
    </div>
  );
}

export default function TasksPage({ params }: TasksPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading tasks..." />}>
          <TasksContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
