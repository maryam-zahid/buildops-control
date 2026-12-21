import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import {
  getClientOptions,
  getProjectManagerOptions,
} from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import ProjectForm from "@/components/projects/project-form";

async function CreateProjectContent() {
  // PROJECT_CREATE is a protected administrator permission.
  await requirePagePermission(Permission.PROJECT_CREATE);

  const [clients, managers] = await Promise.all([
    getClientOptions(),
    getProjectManagerOptions(),
  ]);

  return (
    <>
      <PageHeader
        title="Create Project"
        description="Record the project specification and assign its Project Manager. The Project Manager and the selected client become project members automatically."
        backHref="/dashboard/admin/projects"
        backLabel="Back to Project Access"
      />

      {managers.length === 0 && (
        <Card className="mb-6 space-y-4">
          <p className="text-sm text-warning">
            There is no active Project Manager account yet. Create one before creating a project.
          </p>
          <LinkButton href="/dashboard/admin/users/create" variant="secondary" size="small">
            Create User
          </LinkButton>
        </Card>
      )}

      <ProjectForm clients={clients} managers={managers} canChangeClient />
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
