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
          { label: "Blocked", value: readiness.counts.blocked, description: "A required check fails", tone: "danger" },
          { label: "At Risk", value: readiness.counts.atRisk, description: "Can start, but with a warning", tone: "warning" },
          { label: "Ready", value: readiness.counts.ready, description: "Every evaluated check passes", tone: "success" },
          { label: "Checked", value: readiness.counts.inWindow, description: "Started or starting within 14 days" },
        ]}
      />

      <p className="rounded-lg border border-border bg-surface p-4 text-sm">
        Live checks: predecessors (including hold-point inspections), assignment, failed inspections, open site
        issues and schedule dates. Materials, drawing approval and blocking RFIs are shown as{" "}
        <span className="font-semibold">Not evaluated</span> until those modules are live, so they never change the
        status.
      </p>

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
