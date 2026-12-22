import { Suspense } from "react";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import { getRequirements } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import { Role } from "@/generated/prisma/enums";
import LoadingCard from "@/components/ui/loading-card";
import RequirementsManager from "@/components/projects/requirements-manager";

type RequirementsPageProps = {
  params: Promise<{ projectId: string }>;
};

async function RequirementsContent({ params }: RequirementsPageProps) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, Permission.PROJECT_VIEW);

  const [requirements, permissions] = await Promise.all([
    getRequirements(projectId),
    getEffectivePermissions(user.role),
  ]);

  const canManage = permissions.includes(Permission.REQUIREMENT_MANAGE);

  return (
    <>
      <PageHeader
        title="Client Requirements"
        description={
          canManage
            ? "Every edit is saved as a new revision so changes stay traceable."
            : "Read only. The Project Manager adds and revises requirements; each revision is kept."
        }
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
        actions={
          user.role === Role.ARCHITECT ? (
            <LinkButton href={`/dashboard/projects/${projectId}/drawings`} variant="secondary">
              Open Drawings
            </LinkButton>
          ) : undefined
        }
      />

      <RequirementsManager
        projectId={projectId}
        requirements={requirements}
        canManage={canManage}
      />
    </>
  );
}

export default function RequirementsPage({ params }: RequirementsPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading requirements..." />}>
          <RequirementsContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
