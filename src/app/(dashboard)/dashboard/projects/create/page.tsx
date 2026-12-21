import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getClientOptions } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import ProjectForm from "@/components/projects/project-form";

async function CreateProjectContent() {
  await requirePagePermission(Permission.PROJECT_MANAGE);

  const clients = await getClientOptions();

  return (
    <>
      <PageHeader
        title="Create Project"
        description="Record the project specification. You and the selected client become project members automatically."
        backHref="/dashboard/projects"
        backLabel="Back to Projects"
      />

      <ProjectForm clients={clients} />
    </>
  );
}

export default function CreateProjectPage() {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading project form..." />}>
          <CreateProjectContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
