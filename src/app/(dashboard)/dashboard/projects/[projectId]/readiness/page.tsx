import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { todayInPakistan } from "@/lib/dates";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getProjectReadiness } from "@/services/readiness.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import LiveReadinessBoard from "@/components/readiness/live-readiness-board";
import ReadinessBoard from "@/components/readiness/readiness-board";

type Props = { params: Promise<{ projectId: string }> };

/* E1 Task Readiness: live engine on the project's real tasks (Module 8).
   The earlier demo board stays below for the checks that need demo
   modules (materials, drawings, RFIs, equipment). */

async function ReadinessContent({ params }: Props) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.READINESS_VIEW]);

  const [project, readiness] = await Promise.all([getProjectById(projectId), getProjectReadiness(projectId)]);

  if (!project) {
    notFound();
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <PageHeader
        title="Task Readiness"
        description={`${project.name} · can each upcoming task start, and if not, which record is stopping it?`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <StatGrid
        label="Readiness counts"
        statistics={[
          { label: "Blocked", value: readiness.counts.blocked, description: "A live check fails", tone: "danger" },
          { label: "At Risk", value: readiness.counts.atRisk, description: "Can start, but with a warning", tone: "warning" },
          {
            label: "Live Checks Passed",
            value: readiness.counts.liveChecksPassed,
            description: `Not full readiness: some checks not evaluated. Fully ready: ${readiness.counts.fullyReady}`,
          },
          {
            label: "Checked",
            value: readiness.counts.inWindow,
            description: `Not started, starting within 14 days · ${readiness.counts.notEvaluatedChecks} checks not evaluated`,
          },
        ]}
      />

      <div className="space-y-2 rounded-lg border border-info/40 bg-info/10 p-4 text-sm">
        <p>
          <span className="font-semibold">Partial readiness (hybrid phase).</span> Live checks: predecessors
          (including hold-point inspections), assignment, failed inspections, open site issues and schedule dates.
          Materials, blocking RFIs and referenced drawings are <span className="font-semibold">Not evaluated</span>{" "}
          until those modules are live; the count is shown on every task. A task is shown as plain
          &quot;Ready&quot; only when every applicable check has passed and there is no warning.
        </p>
        <p>
          <span className="font-semibold">Not applicable</span> (no predecessors, no drawing reference) is not missing
          and is not counted. Full readiness verification as defined in SRS 6.8 is pending live integration of
          Modules 4, 6 and 7.
        </p>
      </div>

      <LiveReadinessBoard projectId={projectId} rows={readiness.rows} />

      <details className="app-card">
        <summary className="min-h-11 cursor-pointer content-center font-semibold">
          Demo: all six checks on sample tasks (materials, drawings, RFIs, equipment)
        </summary>
        <div className="mt-4 space-y-4">
          <DemoDataNotice message="Demo readiness for sample tasks, calculated from this session's demo stock, purchase orders, drawings, RFIs, equipment and defects. Nothing here is saved." />
          <ReadinessBoard projectId={projectId} today={todayInPakistan()} />
        </div>
      </details>
    </div>
  );
}

export default function ReadinessPage({ params }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading readiness..." />}>
          <ReadinessContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
