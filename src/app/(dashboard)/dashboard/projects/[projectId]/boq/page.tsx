import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import BoqWorkspace from "@/components/cost/boq-workspace";
import CostPageLinks from "@/components/cost/cost-page-links";

type BoqPageProps = {
  params: Promise<{ projectId: string }>;
};

/* K1 BOQ & Baseline. Real project and access check; BOQ items are demo data. */

async function BoqContent({ params }: BoqPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.COST_VIEW,
  ]);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  // The Project Manager prepares the BOQ; other roles view it.
  const canEdit = user.role === Role.PROJECT_MANAGER;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="BOQ and Baseline"
        description={`${project.name} · bill of quantities with rate analysis. The locked version is the cost baseline.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <CostPageLinks projectId={projectId} current="boq" />

      <DemoDataNotice message="Demo BOQ. Changes are shared with Estimated Cost, Versions and Budget Changes until you reload; nothing is saved." />

      <BoqWorkspace
        projectId={projectId}
        canEdit={canEdit}
        approverName={`${user.firstName} ${user.lastName}`}
      />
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
