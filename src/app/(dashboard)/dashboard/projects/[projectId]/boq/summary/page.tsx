import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { formatNumber } from "@/constants/format";
import { getProjectById } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import CostPageLinks from "@/components/cost/cost-page-links";
import EstimatedCostView from "@/components/cost/estimated-cost-view";

type SummaryPageProps = {
  params: Promise<{ projectId: string }>;
};

/* B1 Estimated Cost. Uses the real project's covered area; the BOQ is demo data. */

async function SummaryContent({ params }: SummaryPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.COST_VIEW]);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Estimated Cost"
        description={`${project.name} · ${project.floors} floors · covered area ${formatNumber(project.coveredArea)} sq ft`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <CostPageLinks projectId={projectId} current="summary" />

      <DemoDataNotice message="Demo BOQ figures, shared with the BOQ, Versions and Budget Changes screens. Cost per sq ft uses this project's real covered area." />

      <EstimatedCostView projectId={projectId} coveredArea={project.coveredArea} />
    </div>
  );
}

export default function EstimatedCostPage({ params }: SummaryPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading estimated cost..." />}>
          <SummaryContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
