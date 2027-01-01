import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requireBoqPage } from "@/lib/boq-page-access";
import { getProjectBoq } from "@/services/boq.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import CostPageLinks from "@/components/cost/cost-page-links";
import BoqVersionsLive from "@/components/boq/boq-versions-live";

type VersionsPageProps = {
  params: Promise<{ projectId: string }>;
};

/* B2 BOQ Versions (LIVE). */

async function VersionsContent({ params }: VersionsPageProps) {
  const { projectId } = await params;
  await requireBoqPage(projectId);
  const boq = await getProjectBoq(projectId);

  if (!boq) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="BOQ Versions" description={`${boq.project.name} · every submitted, locked and archived version`} backHref={`/dashboard/projects/${projectId}`} backLabel="Back to Project" />
      <CostPageLinks projectId={projectId} current="versions" />
      <BoqVersionsLive versions={boq.versions} baselineTotal={boq.baselineTotal} />
    </div>
  );
}

export default function BoqVersionsPage({ params }: VersionsPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading BOQ versions..." />}>
          <VersionsContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
