import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePageProjectAccess } from "@/lib/project-access";
import { calculateItemCost } from "@/lib/boq";
import { Permission } from "@/constants/permissions";
import { roleLabels } from "@/constants/roles";
import { getProjectById } from "@/services/projects.service";
import { demoBaseline, getDemoBoqItems, getDemoBudgetChanges } from "@/demo/boq";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import BudgetChanges from "@/components/cost/budget-changes";
import CostPageLinks from "@/components/cost/cost-page-links";

type BudgetChangesPageProps = {
  params: Promise<{ projectId: string }>;
};

/* K2 Budget Change Request and B7 PM decision (demo data). */

async function BudgetChangesContent({ params }: BudgetChangesPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.COST_VIEW,
  ]);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  const items = getDemoBoqItems().map((item) => ({
    code: item.code,
    label: `${item.code} ${item.description}`,
    total: calculateItemCost(item).total,
  }));

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Budget Changes"
        description={`${project.name} · changes to the locked BOQ. Each approved change creates a new version.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <CostPageLinks projectId={projectId} current="budget-changes" />

      <DemoDataNotice message="Demo budget changes. Requests and decisions are not saved." />

      <BudgetChanges
        initialChanges={getDemoBudgetChanges()}
        items={items}
        baseline={demoBaseline}
        coveredArea={project.coveredArea}
        canRequest={user.role === Role.SITE_SUPERVISOR || user.role === Role.PROJECT_MANAGER}
        canDecide={user.role === Role.PROJECT_MANAGER}
        requester={{ name: `${user.firstName} ${user.lastName}`, role: roleLabels[user.role] }}
      />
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
