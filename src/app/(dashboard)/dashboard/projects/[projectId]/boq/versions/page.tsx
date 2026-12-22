import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import CostPageLinks from "@/components/cost/cost-page-links";
import BoqVersionsView from "@/components/cost/boq-versions-view";

type VersionsPageProps = {
  params: Promise<{ projectId: string }>;
};

/* B6 BOQ Versions and History (read-only, demo data). */

async function VersionsContent({ params }: VersionsPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.COST_VIEW]);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="BOQ Versions"
        description={`${project.name} · the latest locked version is the cost baseline. Every approved budget change creates a new version.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <CostPageLinks projectId={projectId} current="versions" />

      <DemoDataNotice message="Demo version history, shared with the BOQ and Budget Changes screens until you reload." />

      <BoqVersionsView projectId={projectId} />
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
