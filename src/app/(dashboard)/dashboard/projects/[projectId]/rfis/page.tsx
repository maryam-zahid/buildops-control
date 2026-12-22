import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { QualityLinks } from "@/components/quality/inspections";
import { RfisList } from "@/components/quality/rfis";

type Props = { params: Promise<{ projectId: string }>; searchParams: Promise<{ created?: string }> };

/* Q3 RFIs (demo data). */
export default function RfisPage({ params, searchParams }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      loadingLabel="Loading RFIs..."
      render={async ({ project, projectId, role, today }) => {
        const { created } = await searchParams;

        return {
          title: "RFIs",
          description: `${project.name} · requests for information to the Architect or Project Manager.`,
          notice: "Demo RFIs, shared with Task Readiness and Delays until you reload. Nothing is saved and nobody is notified.",
          nav: <QualityLinks projectId={projectId} current="rfis" />,
          body: (
            <RfisList
              projectId={projectId}
              canRaise={role === Role.SITE_SUPERVISOR || role === Role.PROJECT_MANAGER}
              today={today}
              created={created ?? null}
            />
          ),
        };
      }}
    />
  );
}
