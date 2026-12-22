import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { Permission } from "@/constants/permissions";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import MaterialRequestsList from "@/components/procurement/material-requests-list";
import ProjectPicker from "@/components/procurement/project-picker";

type MaterialRequestsPageProps = {
  searchParams: Promise<{ project?: string }>;
};

/* R3 Material Requests list (demo data, real project access). */

async function MaterialRequestsContent({ searchParams }: MaterialRequestsPageProps) {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const { project } = await searchParams;
  const { projects, selected } = await loadProcurementProjects(project);

  const canCreate = user.role === Role.PROCUREMENT_OFFICER;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Material Requests"
        description="Request materials after checking stock. The Project Manager approves or rejects each request."
        actions={
          canCreate && selected ? (
            <LinkButton href={`/dashboard/procurement/material-requests/new?project=${selected.id}`}>
              New Request
            </LinkButton>
          ) : undefined
        }
      />

      <DemoDataNotice message="Demo material requests, shared with Stock and the Procurement Dashboard until you reload. Nothing is saved." />

      {!selected ? (
        <EmptyState title="No projects" description="You are not a member of any project yet." />
      ) : (
        <>
          <ProjectPicker projects={projects} selectedId={selected.id} />
          <MaterialRequestsList key={selected.id} projectId={selected.id} />
        </>
      )}
    </div>
  );
}

export default function MaterialRequestsPage({ searchParams }: MaterialRequestsPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading material requests..." />}>
          <MaterialRequestsContent searchParams={searchParams} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
