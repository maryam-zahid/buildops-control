import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requireBoqPage } from "@/lib/boq-page-access";
import { getProjectBoq } from "@/services/boq.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import CostPageLinks from "@/components/cost/cost-page-links";
import BoqSummaryLive from "@/components/boq/boq-summary-live";

type SummaryPageProps = {
  params: Promise<{ projectId: string }>;
};

/* B1 Estimated Cost (LIVE), calculated from the BOQ items. */

async function SummaryContent({ params }: SummaryPageProps) {
  const { projectId } = await params;
  await requireBoqPage(projectId);
  const boq = await getProjectBoq(projectId);

  if (!boq) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Estimated Cost" description={`${boq.project.name} · totals from the BOQ rate analysis`} backHref={`/dashboard/projects/${projectId}`} backLabel="Back to Project" />
      <CostPageLinks projectId={projectId} current="summary" />
      <BoqSummaryLive boq={boq} />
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
