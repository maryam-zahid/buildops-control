import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { LinkButton } from "@/components/ui/button";
import { InspectionsList, QualityLinks } from "@/components/quality/inspections";

type Props = { params: Promise<{ projectId: string }>; searchParams: Promise<{ created?: string }> };

/* Q1 Inspections (demo data). */
export default function InspectionsPage({ params, searchParams }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      loadingLabel="Loading inspections..."
      render={async ({ project, projectId, role, today }) => {
        const { created } = await searchParams;

        return {
          title: "Inspections",
          description: `${project.name} · checklist inspections; a failed item raises a defect.`,
          notice: "Demo inspections, shared with Defects and Task Readiness until you reload. Photos are not uploaded and nothing is saved.",
          nav: <QualityLinks projectId={projectId} current="inspections" />,
          actions:
            role === Role.SITE_SUPERVISOR ? (
              <LinkButton href={`/dashboard/projects/${projectId}/inspections/new`}>Record Inspection</LinkButton>
            ) : undefined,
          body: <InspectionsList projectId={projectId} canRecord={role === Role.SITE_SUPERVISOR} today={today} justCreated={created ?? null} />,
        };
      }}
    />
  );
}
