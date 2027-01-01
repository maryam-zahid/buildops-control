import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requireBoqPage } from "@/lib/boq-page-access";
import { getBoqFormOptions, getProjectBoq } from "@/services/boq.service";
import { getLatestMaterialRates } from "@/services/rates.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import BoqLive from "@/components/boq/boq-live";
import CostPageLinks from "@/components/cost/cost-page-links";

type BoqPageProps = {
  params: Promise<{ projectId: string }>;
};

/* K1 BOQ and Baseline (LIVE). */

async function BoqContent({ params }: BoqPageProps) {
  const { projectId } = await params;
  await requireBoqPage(projectId);
  const boq = await getProjectBoq(projectId);

  if (!boq) {
    notFound();
  }

  const [materials, tasks] = boq.canEdit ? await Promise.all([getLatestMaterialRates(), getBoqFormOptions(projectId)]) : [[], []];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="BOQ and Baseline"
        description={`${boq.project.name} · bill of quantities with rate analysis. The Client-approved, locked version is the cost baseline.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />
      <CostPageLinks projectId={projectId} current="boq" />
      <BoqLive boq={boq} materials={materials} tasks={tasks} />
    </div>
  );
}

export default function BoqPage({ params }: BoqPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading BOQ..." />}>
          <BoqContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
