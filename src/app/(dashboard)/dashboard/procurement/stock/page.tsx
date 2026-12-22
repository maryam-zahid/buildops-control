import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { loadProcurementProjects } from "@/lib/procurement-projects";
import { Permission } from "@/constants/permissions";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import ProjectPicker from "@/components/procurement/project-picker";
import StockWorkspace from "@/components/procurement/stock-workspace";

type StockPageProps = {
  searchParams: Promise<{ project?: string; material?: string }>;
};

/* R2 Stock. Real project list and access; stock ledger is demo data.
   Only the Procurement / Store Officer records movements. */

async function StockContent({ searchParams }: StockPageProps) {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const { project: requestedProject, material } = await searchParams;
  const { projects, selected } = await loadProcurementProjects(requestedProject);

  const canRecord = user.role === Role.PROCUREMENT_OFFICER;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Stock"
        description={
          canRecord
            ? "Available = opening + received + returned − issued − wasted, from the stock ledger."
            : "Read-only view of the stock ledger. The Procurement / Store Officer records movements."
        }
      />

      <DemoDataNotice message="Demo stock ledger. Movements are shared with the Procurement Dashboard and Material Requests until you reload; nothing is saved." />

      {!selected ? (
        <EmptyState title="No projects" description="You are not a member of any project yet." />
      ) : (
        <>
          <ProjectPicker projects={projects} selectedId={selected.id} />
          <StockWorkspace
            key={selected.id}
            projectId={selected.id}
            canRecord={canRecord}
            recorderName={`${user.firstName} ${user.lastName}`}
            initialMaterialId={material ?? null}
          />
        </>
      )}
    </div>
  );
}

export default function StockPage({ searchParams }: StockPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading stock..." />}>
          <StockContent searchParams={searchParams} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
