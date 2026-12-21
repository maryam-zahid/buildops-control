import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getProjectPlan } from "@/services/tasks.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import GanttChart from "@/components/tasks/gantt-chart";

type SchedulePageProps = {
  params: Promise<{ projectId: string }>;
};

function Legend() {
  const items = [
    { label: "Critical task", className: "border-danger bg-danger/20" },
    { label: "Task with float", className: "border-info bg-info/15" },
    { label: "Verified progress", className: "border-primary bg-primary" },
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

async function ScheduleContent({ params }: SchedulePageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.TASK_VIEW,
  ]);

  const [project, phases] = await Promise.all([
    getProjectById(projectId),
    getProjectPlan(projectId),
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
