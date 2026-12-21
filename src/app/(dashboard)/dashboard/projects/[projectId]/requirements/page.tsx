import { Suspense } from "react";

import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";
import { Permission } from "@/constants/permissions";
import { getRequirements } from "@/services/projects.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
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

  return (
    <>
      <PageHeader
        title="Client Requirements"
        description="Every edit is saved as a new revision so changes stay traceable."
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <RequirementsManager
        projectId={projectId}
        requirements={requirements}
        canManage={permissions.includes(Permission.REQUIREMENT_MANAGE)}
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
