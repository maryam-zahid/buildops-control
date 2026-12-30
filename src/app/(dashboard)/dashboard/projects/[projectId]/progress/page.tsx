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
import ProgressDrilldown from "@/components/progress/progress-drilldown";
import ConfirmedDelays from "@/components/progress/confirmed-delays";
import { getConfirmedDelaySummary } from "@/services/delays.service";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { getProjectPlan } from "@/services/tasks.service";

import {
  formatDate,
  formatPercent,
  formatPercentPoints,
} from "@/constants/project";

type ProgressPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProgressContent({ params }: ProgressPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.PROGRESS_VIEW,
  ]);

  const permissions = await getEffectivePermissions(user.role);
  const canViewTasks = permissions.includes(Permission.TASK_VIEW);

  const [project, progress, plan, confirmedDelays] = await Promise.all([
    getProjectById(projectId),
    getProjectProgress(projectId),
    canViewTasks ? getProjectPlan(projectId) : null,
    getConfirmedDelaySummary(projectId),
  ]);

  if (!project) {
    notFound();
  }

  const gap = Math.round((progress.projectPercent - progress.plannedPercentToday) * 10) / 10;

  const notStarted = progress.isBeforePlannedStart;

  const gapDescription =
    gap > 0
      ? "Percentage points ahead of the planned progress"
      : gap < 0
        ? "Percentage points behind the planned progress"
        : "Exactly on the planned progress";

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
            value: formatPercent(progress.projectPercent),
            description: "Complete, weighted by planned effort",
            tone: "success",
          },
          {
            label: "Planned by Today",
            value: formatPercent(progress.plannedPercentToday),
            description: "What the CPM schedule expects by today",
          },
          {
            label: "Ahead / Behind",
            value: formatPercentPoints(gap),
            description: gapDescription,
            tone: gap > 0 ? "success" : gap < 0 ? "danger" : "default",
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
              description={`Cumulative percent by week from the project start (W0). Verified progress is placed on the date the supervisor verified it. ${progress.plannedSource === "BASELINE" ? "The planned line is the approved baseline." : "The plan is not approved yet, so the planned line follows the current schedule."}`}
            />

            {notStarted && (
              <p className="mb-4 text-sm text-info">
                The planned start date is {formatDate(project.startDate)}. Work verified
                before that date is shown at W0.
              </p>
            )}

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
                    <p className="text-2xl font-bold tabular-nums">{formatPercent(floor.percent)}</p>
                    <p className="text-xs text-muted">{floor.taskCount} tasks</p>
                  </li>
                ))}
              </ul>
            </Card>
          </div>

          {plan && (
            <ProgressDrilldown
              projectId={projectId}
              phases={plan}
              phasePercents={Object.fromEntries(progress.phases.map((phase) => [phase.id, phase.percent]))}
            />
          )}
        </>
      )}

      <ConfirmedDelays delays={confirmedDelays} />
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
