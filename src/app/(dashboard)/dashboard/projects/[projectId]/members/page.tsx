import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import {
  getProjectMembersForAdmin,
  getProjectTeam,
} from "@/services/project-members.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import ProjectMembersManager from "@/components/projects/project-members-manager";
import ProjectTeamList from "@/components/projects/project-team-list";

type ProjectMembersPageProps = {
  params: Promise<{ projectId: string }>;
};

async function ProjectMembersContent({ params }: ProjectMembersPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, Permission.PROJECT_VIEW);

  const permissions = await getEffectivePermissions(user.role);

  // Membership management stays an administrator responsibility.
  const canManage = permissions.includes(Permission.PROJECT_MEMBER_MANAGE);

  const data = canManage
    ? await getProjectMembersForAdmin(projectId)
    : await getProjectTeam(projectId);

  if (!data) {
    notFound();
  }

  const countRole = (role: string) =>
    data.members.filter((member) => member.role === role).length;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Project Members"
        description={`${data.project.name} · Project Manager: ${data.project.managerName ?? "Not assigned"}`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <StatGrid
        label="Project team statistics"
        statistics={[
          { label: "Members", value: data.members.length, description: "People with access to this project" },
          { label: "Site Supervisors", value: countRole("SITE_SUPERVISOR"), description: "Supervise and verify site work" },
          { label: "Workers", value: countRole("WORKER"), description: "Submit progress on assigned tasks" },
          {
            label: "Project Manager",
            value: data.project.managerName ? 1 : 0,
            description: data.project.managerName ?? "Not assigned",
            tone: data.project.managerName ? "success" : "danger",
          },
        ]}
      />

      <div className="max-w-4xl">
        {canManage ? <ProjectMembersManager data={data} /> : <ProjectTeamList data={data} />}
      </div>
    </div>
  );
}

export default function ProjectMembersPage({ params }: ProjectMembersPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading project members..." />}>
          <ProjectMembersContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
