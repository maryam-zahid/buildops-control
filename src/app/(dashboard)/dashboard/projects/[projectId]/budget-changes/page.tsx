import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requireBoqPage } from "@/lib/boq-page-access";
import { getProjectBudgetChanges } from "@/services/budget-changes.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import CostPageLinks from "@/components/cost/cost-page-links";
import BudgetChangesLive from "@/components/boq/budget-changes-live";

type BudgetChangesPageProps = {
  params: Promise<{ projectId: string }>;
};

/* K2 Budget Change Requests, PM / Client decisions and the Budget Change Summary (LIVE). */

async function BudgetChangesContent({ params }: BudgetChangesPageProps) {
  const { projectId } = await params;
  await requireBoqPage(projectId);
  const data = await getProjectBudgetChanges(projectId);

  if (!data) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Budget Changes"
        description={`${data.projectName} · changes after the Client locked the BOQ`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />
      <CostPageLinks projectId={projectId} current="budget-changes" />
      <BudgetChangesLive data={data} projectId={projectId} />
    </div>
  );
}

export default function BudgetChangesPage({ params }: BudgetChangesPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading budget changes..." />}>
          <BudgetChangesContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
