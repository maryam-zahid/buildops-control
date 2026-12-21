import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getProjectProgress } from "@/services/progress.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import ProgressBar from "@/components/ui/progress-bar";
import StatGrid from "@/components/ui/stat-grid";
import SCurveChart from "@/components/progress/s-curve-chart";

type ProgressPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProgressContent({ params }: ProgressPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.PROGRESS_VIEW,
  ]);

  const [project, progress] = await Promise.all([
    getProjectById(projectId),
    getProjectProgress(projectId),
  ]);

  if (!project) {
    notFound();
  }

  const gap = Math.round((progress.projectPercent - progress.plannedPercentToday) * 10) / 10;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Progress Monitoring"
        description={`${project.name} · only work verified by the site supervisor is counted.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <StatGrid
        label="Progress summary"
        statistics={[
          {
            label: "Verified Progress",
            value: progress.projectPercent,
            description: "Percent complete, weighted by planned effort",
            tone: "success",
          },
          {
            label: "Planned by Today",
            value: progress.plannedPercentToday,
            description: "Percent the schedule expects by today",
          },
          {
            label: "Ahead / Behind",
            value: gap,
            description: gap >= 0 ? "Percentage points ahead of plan" : "Percentage points behind plan",
            tone: gap >= 0 ? "success" : "danger",
          },
          {
            label: "Completed Tasks",
            value: progress.taskCounts.completed,
            description: `Of ${progress.taskCounts.total} tasks`,
          },
        ]}
      />

      {progress.taskCounts.total === 0 ? (
        <EmptyState
          title="No tasks planned yet"
          description="Progress appears once tasks exist and workers' reports are verified."
        />
      ) : (
        <>
          <Card>
            <CardHeader
              title="Planned vs Verified (S-curve)"
              description="Cumulative percent by week from the project start."
            />
            <SCurveChart points={progress.sCurve} />
          </Card>

          <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
            <Card className="space-y-5">
              <CardHeader title="Progress by Phase" />
              {progress.phases.map((phase) => (
                <ProgressBar
                  key={phase.id}
                  value={phase.percent}
                  label={`${phase.name} (${phase.taskCount} tasks)`}
                />
              ))}
            </Card>

            <Card className="space-y-5">
              <CardHeader
                title="Progress by Floor"
                description="Based on the floor recorded on each task."
              />

              <ul className="grid grid-cols-2 gap-3 tablet:grid-cols-3">
                {progress.floors.map((floor) => (
                  <li
                    key={floor.floor}
                    className={`rounded-lg border p-3 ${
                      floor.percent >= 100
                        ? "border-success/40 bg-success/10"
                        : floor.percent > 0
                          ? "border-primary/50 bg-primary/10"
                          : "border-border"
                    }`}
                  >
                    <p className="break-words text-sm font-semibold">{floor.floor}</p>
                    <p className="text-2xl font-bold tabular-nums">{floor.percent}%</p>
                    <p className="text-xs text-muted">{floor.taskCount} tasks</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}

export default function ProgressPage({ params }: ProgressPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading progress..." />}>
          <ProgressContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
