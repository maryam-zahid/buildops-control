import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { RfiForm } from "@/components/quality/rfis";

type Props = { params: Promise<{ projectId: string }> };

/* Q3 Raise RFI (Site Supervisor or Project Manager). */
export default function NewRfiPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      allowedRoles={[Role.SITE_SUPERVISOR, Role.PROJECT_MANAGER]}
      loadingLabel="Loading form..."
      render={({ project, projectId, role, userName }) => ({
        title: "Raise RFI",
        description: project.name,
        notice: "Demo form. The RFI is added to this session's demo data only; nobody is notified.",
        backHref: `/dashboard/projects/${projectId}/rfis`,
        backLabel: "Back to RFIs",
        body: <RfiForm projectId={projectId} raiserName={userName} raiserRole={role === Role.PROJECT_MANAGER ? "Project Manager" : "Site Supervisor"} />,
      })}
    />
  );
}
