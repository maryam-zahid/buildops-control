import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { InspectionForm } from "@/components/quality/inspections";

type Props = { params: Promise<{ projectId: string }>; searchParams: Promise<{ task?: string }> };

/* Q1 Inspection Checklist (Site Supervisor). */
export default function NewInspectionPage({ params, searchParams }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      allowedRoles={[Role.SITE_SUPERVISOR]}
      loadingLabel="Loading checklist..."
      render={async ({ project, projectId, userName }) => {
        const { task } = await searchParams;

        return {
          title: "Record Inspection",
          description: project.name,
          notice: "Demo checklist. The result is added to this session's demo data only; nothing is saved.",
          backHref: `/dashboard/projects/${projectId}/inspections`,
          backLabel: "Back to Inspections",
          body: <InspectionForm projectId={projectId} inspectorName={userName} initialTaskId={task ?? null} />,
        };
      }}
    />
  );
}
