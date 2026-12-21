import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getPhaseOptions, getTaskDetails } from "@/services/tasks.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import TaskForm from "@/components/tasks/task-form";

type EditTaskPageProps = {
  params: Promise<{ projectId: string; taskId: string }>;
};

async function EditTaskContent({ params }: EditTaskPageProps) {
  const { projectId, taskId } = await params;

  await requirePageProjectAccess(projectId, Permission.TASK_MANAGE);

  const [task, phases] = await Promise.all([
    getTaskDetails(projectId, taskId),
    getPhaseOptions(projectId),
  ]);

  if (!task) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title="Edit Task"
        description="Changing the duration recalculates the schedule for the whole project."
        backHref={`/dashboard/projects/${projectId}/tasks/${taskId}`}
        backLabel="Back to Task"
      />

      <TaskForm key={task.id} projectId={projectId} phases={phases} task={task} />
    </>
  );
}

export default function EditTaskPage({ params }: EditTaskPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading task..." />}>
          <EditTaskContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
