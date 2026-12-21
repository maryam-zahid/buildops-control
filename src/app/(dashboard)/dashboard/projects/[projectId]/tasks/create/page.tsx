import { Suspense } from "react";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getPhaseOptions } from "@/services/tasks.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import { LinkButton } from "@/components/ui/button";
import LoadingCard from "@/components/ui/loading-card";
import TaskForm from "@/components/tasks/task-form";

type CreateTaskPageProps = {
  params: Promise<{ projectId: string }>;
};

async function CreateTaskContent({ params }: CreateTaskPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, Permission.TASK_MANAGE);

  const phases = await getPhaseOptions(projectId);

  return (
    <>
      <PageHeader
        title="Create Task"
        description="Add dependencies and the team after the task is created."
        backHref={`/dashboard/projects/${projectId}/tasks`}
        backLabel="Back to Tasks"
      />

      {phases.length === 0 ? (
        <EmptyState
          title="Add a phase first"
          description="Every task belongs to a phase of the work breakdown structure."
          action={
            <LinkButton href={`/dashboard/projects/${projectId}/tasks`}>Go to Tasks</LinkButton>
          }
        />
      ) : (
        <TaskForm projectId={projectId} phases={phases} />
      )}
    </>
  );
}

export default function CreateTaskPage({ params }: CreateTaskPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading task form..." />}>
          <CreateTaskContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
