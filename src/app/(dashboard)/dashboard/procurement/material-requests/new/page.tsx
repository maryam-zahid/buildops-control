import { Suspense } from "react";
import { redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { Permission } from "@/constants/permissions";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import MaterialRequestForm from "@/components/procurement/material-request-form";

type NewRequestPageProps = {
  searchParams: Promise<{ project?: string; copy?: string }>;
};

/* R3 New Material Request. Only the Procurement / Store Officer. */

async function NewRequestContent({ searchParams }: NewRequestPageProps) {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);

  if (user.role !== Role.PROCUREMENT_OFFICER) {
    redirect("/dashboard/procurement/material-requests");
  }

  const { project, copy } = await searchParams;
  const { selected } = await loadProcurementProjects(project);

  if (!selected) {
    return <EmptyState title="No projects" description="You are not a member of any project yet." />;
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="New Material Request"
        description={selected.name}
        backHref={`/dashboard/procurement/material-requests?project=${selected.id}`}
        backLabel="Back to Material Requests"
      />

      <DemoDataNotice message="Demo data. Submitting shows the request as Pending approval; nothing is saved." />

      <MaterialRequestForm
        projectId={selected.id}
        requesterName={`${user.firstName} ${user.lastName}`}
        copyFromId={copy ?? null}
      />
    </div>
  );
}

export default function NewMaterialRequestPage({ searchParams }: NewRequestPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading form..." />}>
          <NewRequestContent searchParams={searchParams} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
