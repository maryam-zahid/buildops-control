import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getProjectAccessOverview } from "@/services/project-members.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import ProjectAccessDirectory from "@/components/projects/project-access-directory";

async function ProjectAccessContent() {
  await requirePagePermission(Permission.PROJECT_MEMBER_MANAGE);

  const projects = await getProjectAccessOverview();

  const members = projects.reduce((sum, project) => sum + project.memberCount, 0);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Project Access"
        description="Create projects, assign their Project Managers and add members. Users only see records of projects they belong to."
        backHref="/dashboard/admin"
        backLabel="Back to Administration"
        actions={<LinkButton href="/dashboard/projects/create">Create Project</LinkButton>}
      />

      <StatGrid
        label="Project access statistics"
        statistics={[
          { label: "Projects", value: projects.length, description: "Registered construction projects" },
          { label: "Project Memberships", value: members, description: "User assignments across projects" },
          {
            label: "Without Project Manager",
            value: projects.filter((project) => !project.managerName).length,
            description: "Projects that need a manager assigned",
            tone: "danger",
          },
          {
            label: "Without Client",
            value: projects.filter((project) => !project.clientName).length,
            description: "Projects with no client selected",
            tone: "warning",
          },
        ]}
      />

      <ProjectAccessDirectory projects={projects} />
    </div>
  );
}

export default function ProjectAccessPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading project access..." />}>
          <ProjectAccessContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
