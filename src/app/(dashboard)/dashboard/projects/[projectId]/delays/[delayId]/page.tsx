import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import { DelayChain } from "@/components/delays/delays";

type Props = { params: Promise<{ projectId: string; delayId: string }> };

/* E3 Delay Chain: confirm or remove suggested links, add links. */
export default function DelayPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.DELAY_VIEW]}
      loadingLabel="Loading delay chain..."
      render={async ({ project, projectId, role, userName }) => {
        const { delayId } = await params;

        return {
          title: "Delay Chain",
          description: project.name,
          notice: "Demo delay chain. Link decisions last until you reload; nothing is saved.",
          backHref: `/dashboard/projects/${projectId}/delays`,
          backLabel: "Back to Delays",
          body: <DelayChain projectId={projectId} delayId={delayId} canDecide={role === Role.PROJECT_MANAGER} userName={userName} />,
        };
      }}
    />
  );
}
