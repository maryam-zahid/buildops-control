import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { Permission } from "@/constants/permissions";

import PageContainer from "@/components/layout/page-container";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import MaterialRequestDetail from "@/components/procurement/material-request-detail";

type RequestDetailPageProps = {
  params: Promise<{ mrId: string }>;
  searchParams: Promise<{ project?: string; created?: string }>;
};

/* R3 Material Request detail (demo data, real project access). */

async function RequestDetailContent({ params, searchParams }: RequestDetailPageProps) {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const { mrId } = await params;
  const { project, created } = await searchParams;
  const { selected } = await loadProcurementProjects(project);

  if (!selected) {
    return <EmptyState title="No projects" description="You are not a member of any project yet." />;
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <DemoDataNotice message={`Demo material request for ${selected.name}. Nothing is saved.`} />

      <MaterialRequestDetail
        projectId={selected.id}
        requestId={mrId}
        justCreated={created === "1"}
        canCreate={user.role === Role.PROCUREMENT_OFFICER}
      />
    </div>
  );
}

export default function MaterialRequestDetailPage({ params, searchParams }: RequestDetailPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading material request..." />}>
          <RequestDetailContent params={params} searchParams={searchParams} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
