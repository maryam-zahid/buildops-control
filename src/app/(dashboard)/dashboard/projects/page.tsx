import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import { getProjects } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import ProjectsDirectory from "@/components/projects/projects-directory";

async function ProjectsContent() {
  const user = await requirePagePermission(Permission.PROJECT_VIEW);

  const [projects, permissions] = await Promise.all([
    getProjects(),
    getEffectivePermissions(user.role),
  ]);

  // Only the administrator holds PROJECT_CREATE.
  const canCreate = permissions.includes(Permission.PROJECT_CREATE);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Projects"
        description={
          canCreate
            ? "Every construction project in the system."
            : "Construction projects you are assigned to."
        }
        actions={
          canCreate ? (
            <LinkButton href="/dashboard/projects/create">Create Project</LinkButton>
          ) : undefined
        }
      />

      <StatGrid
        label="Project statistics"
        statistics={[
          { label: "Total Projects", value: projects.length, description: "Projects you can access" },
          {
            label: "Active",
            value: projects.filter((project) => project.status === "ACTIVE").length,
            description: "Currently under construction",
            tone: "success",
          },
          {
            label: "Planning",
            value: projects.filter((project) => project.status === "PLANNING").length,
            description: "Being planned",
          },
          {
            label: "On Hold",
            value: projects.filter((project) => project.status === "ON_HOLD").length,
            description: "Paused projects",
            tone: "warning",
          },
        ]}
      />

      <ProjectsDirectory projects={projects} canCreate={canCreate} />
    </div>
  );
}

export default function ProjectsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading projects..." />}>
          <ProjectsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
