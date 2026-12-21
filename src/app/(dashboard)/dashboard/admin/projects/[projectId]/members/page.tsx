import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getProjectMembersForAdmin } from "@/services/project-members.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import ProjectMembersManager from "@/components/projects/project-members-manager";

type ProjectMembersPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProjectMembersContent({ params }: ProjectMembersPageProps) {
  await requirePagePermission(Permission.PROJECT_MEMBER_MANAGE);

  const { projectId } = await params;

  const data = await getProjectMembersForAdmin(projectId);

  if (!data) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title={`Members: ${data.project.name}`}
        description="The Project Manager who created the project and its client were added automatically."
        backHref="/dashboard/admin/projects"
        backLabel="Back to Project Access"
      />

      <ProjectMembersManager
        projectId={projectId}
        members={data.members}
        availableUsers={data.availableUsers}
      />
    </>
  );
}

export default function ProjectMembersPage({ params }: ProjectMembersPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading project members..." />}>
          <ProjectMembersContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
