import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getTaskForSubmission } from "@/services/progress-reports.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import ProgressBar from "@/components/ui/progress-bar";
import SubmitProgressForm from "@/components/site/submit-progress-form";

import { formatDate, formatQuantity } from "@/constants/project";

type SubmitPageProps = {
  params: Promise<{ taskId: string }>;
};

async function SubmitContent({ params }: SubmitPageProps) {
  const user = await requirePagePermission(Permission.PROGRESS_SUBMIT);

  if (user.role !== Role.WORKER) {
    redirect("/dashboard/site/my-tasks");
  }

  const { taskId } = await params;

  const task = await getTaskForSubmission(taskId);

  if (!task) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title="Submit Progress"
        description={`${task.name} · ${task.projectName}`}
        backHref="/dashboard/site/my-tasks"
        backLabel="Back to My Tasks"
      />

      <Card className="mb-6 space-y-4">
        <dl className="grid grid-cols-2 gap-3 text-sm tablet:grid-cols-4">
          <div>
            <dt className="app-description">Phase</dt>
            <dd>{task.phaseName}</dd>
          </div>
          <div>
            <dt className="app-description">Floor / Zone</dt>
            <dd>{[task.floor, task.zone].filter(Boolean).join(" / ") || "Not specified"}</dd>
          </div>
          <div>
            <dt className="app-description">Deadline</dt>
            <dd>{formatDate(task.plannedEnd)}</dd>
          </div>
          <div>
            <dt className="app-description">Verified So Far</dt>
            <dd>{formatQuantity(task.verifiedQuantity, task.unit ?? "%")}</dd>
          </div>
        </dl>
        <ProgressBar value={task.progressPercent} label="Verified progress" />
      </Card>

      {task.blockedReason ? (
        <p role="status" className="rounded-lg border border-warning/40 bg-warning/10 p-4 text-sm font-medium">
          {task.blockedReason}
        </p>
      ) : (
        <SubmitProgressForm task={task} />
      )}
    </>
  );
}

export default function SubmitProgressPage({ params }: SubmitPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading task..." />}>
          <SubmitContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
