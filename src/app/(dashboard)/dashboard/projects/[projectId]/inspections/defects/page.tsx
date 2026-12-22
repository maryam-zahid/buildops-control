import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { DefectsList, QualityLinks } from "@/components/quality/inspections";

type Props = { params: Promise<{ projectId: string }> };

/* Q2 Defects and Re-inspection (demo data). */
export default function DefectsPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.QUALITY_VIEW]}
      loadingLabel="Loading defects..."
      render={({ project, projectId, role, today }) => ({
        title: "Defects and Re-inspection",
        description: `${project.name} · open defects block their task until a re-inspection passes.`,
        notice: "Demo defects, raised by failed demo inspections. Nothing is saved.",
        nav: <QualityLinks projectId={projectId} current="defects" />,
        body: <DefectsList projectId={projectId} canReinspect={role === Role.SITE_SUPERVISOR} today={today} />,
      })}
    />
  );
}
