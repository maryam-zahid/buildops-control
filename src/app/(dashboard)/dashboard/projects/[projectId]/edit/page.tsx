import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import {
  getClientOptions,
  getProjectById,
} from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import ProjectForm from "@/components/projects/project-form";

type EditProjectPageProps = {
  params: Promise<{ projectId: string }>;
};

async function EditProjectContent({ params }: EditProjectPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, Permission.PROJECT_MANAGE);

  const [project, clients] = await Promise.all([
    getProjectById(projectId),
    getClientOptions(),
  ]);

  if (!project) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title="Edit Project"
        description="Update the project specification, client, schedule and status."
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <ProjectForm key={project.id} project={project} clients={clients} />
    </>
  );
}

export default function EditProjectPage({ params }: EditProjectPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading project..." />}>
          <EditProjectContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
