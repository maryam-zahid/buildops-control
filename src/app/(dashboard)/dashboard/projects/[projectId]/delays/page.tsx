import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { DelayReportsList } from "@/components/delays/delays";

type Props = { params: Promise<{ projectId: string }> };

/* E2 Delay Reports (Project Manager; demo data). */
export default function DelaysPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.DELAY_VIEW]}
      loadingLabel="Loading delay reports..."
      render={({ project, projectId }) => ({
        title: "Delay Reports",
        description: `${project.name} · delays reported from site issues, with their causes.`,
        notice: "Demo delay reports. Confirmations last until you reload; nothing is saved.",
        body: <DelayReportsList projectId={projectId} />,
      })}
    />
  );
}
