import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { formatDate } from "@/constants/project";
import { getProjectById } from "@/services/projects.service";
import { getProjectPlan } from "@/services/tasks.service";
import { getScheduleSummary } from "@/services/schedule.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import GanttChart from "@/components/tasks/gantt-chart";
import PlanApprovalPanel from "@/components/tasks/plan-approval-panel";
import StatGrid from "@/components/ui/stat-grid";

import type { ScheduleSummary } from "@/types/task.types";

type SchedulePageProps = {
  params: Promise<{ projectId: string }>;
};

function Legend() {
  const items = [
    { label: "Critical task", className: "border-danger bg-danger/20" },
    { label: "Task with float", className: "border-info bg-info/15" },
    { label: "Verified progress", className: "border-primary bg-primary" },
    { label: "Approved baseline", className: "border-muted bg-muted/40" },
  ];

  return (
    <Card className="flex flex-wrap items-center gap-x-6 gap-y-3 text-sm">
      {items.map((item) => (
        <span key={item.label} className="flex items-center gap-2">
          <span aria-hidden="true" className={`h-3 w-6 rounded border ${item.className}`} />
          {item.label}
        </span>
      ))}
      <span className="flex items-center gap-2">
        <span aria-hidden="true" className="h-4 w-0.5 bg-primary-text" />
        Today
      </span>
    </Card>
  );
}

function scheduleStatistics(summary: ScheduleSummary) {
  const late = summary.daysLateVsExpected;

  return [
    {
      label: "Expected Completion",
      value: formatDate(summary.expectedCompletion),
      description: "Date agreed for the project",
    },
    {
      label: "Baseline Finish",
      value: summary.baselineFinish ? formatDate(summary.baselineFinish) : "Not approved",
      description: summary.baselineVersion > 0 ? `Baseline v${summary.baselineVersion}` : "Approve the plan to set it",
    },
    {
      label: "Forecast Finish",
      value: summary.forecastFinish ? formatDate(summary.forecastFinish) : "No tasks",
      description: "From today's verified progress and the CPM network",
      tone: late > 0 ? ("danger" as const) : ("success" as const),
    },
    {
      label: "Against Expected",
      value: late > 0 ? `${late} days late` : "On time",
      description:
        summary.daysLateVsBaseline > 0
          ? `${summary.daysLateVsBaseline} days behind the baseline`
          : "Forecast is within the baseline",
      tone: late > 0 ? ("warning" as const) : ("success" as const),
    },
  ];
}

async function ScheduleContent({ params }: SchedulePageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.TASK_VIEW,
  ]);

  const [project, phases, summary] = await Promise.all([
    getProjectById(projectId),
    getProjectPlan(projectId),
    getScheduleSummary(projectId),
  ]);

  if (!project) {
    notFound();
  }

  const hasTasks = phases.some((phase) => phase.tasks.length > 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Schedule and Gantt Chart"
        description={`${project.name} · planned from ${new Date(project.startDate).toLocaleDateString("en-GB", { timeZone: "UTC", dateStyle: "medium" })} using the Critical Path Method.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      {summary.daysLateVsExpected > 0 && (
        <p role="alert" className="rounded-lg border border-danger/40 bg-danger/10 p-4 text-sm font-medium">
          Forecast finish is {summary.daysLateVsExpected} days after the expected completion date ({formatDate(summary.expectedCompletion)}). Check the critical tasks and delays.
        </p>
      )}

      <StatGrid label="Schedule dates" statistics={scheduleStatistics(summary)} />

      <PlanApprovalPanel
        projectId={projectId}
        summary={summary}
        canApprove={user.role === Role.PROJECT_MANAGER}
      />

      {hasTasks ? (
        <>
          <Legend />
          <GanttChart
            projectId={projectId}
            projectStart={project.startDate}
            phases={phases.filter((phase) => phase.tasks.length > 0)}
          />
        </>
      ) : (
        <EmptyState
          title="Nothing to schedule yet"
          description="Create phases and tasks to see the Gantt chart."
        />
      )}
    </div>
  );
}

export default function SchedulePage({ params }: SchedulePageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="full">
        <Suspense fallback={<LoadingCard label="Loading schedule..." />}>
          <ScheduleContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
