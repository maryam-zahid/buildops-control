import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import CostEntries from "@/components/finance/cost-entries";
import CostTraceLinks from "@/components/finance/cost-trace-links";

type Props = { params: Promise<{ projectId: string }> };

/* K5 Labour and Other Costs (Project Manager; Admin views). */
export default function CostsPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.COST_VIEW]}
      allowedRoles={[Role.PROJECT_MANAGER, Role.SYSTEM_ADMIN]}
      loadingLabel="Loading costs..."
      render={({ project, projectId, role, userName }) => ({
        title: "Labour and Other Costs",
        description: project.name,
        notice: "Demo cost entries, used by the cost reports until you reload. Nothing is saved.",
        nav: <CostTraceLinks projectId={projectId} current="costs" />,
        body: <CostEntries projectId={projectId} canRecord={role === Role.PROJECT_MANAGER} recorderName={userName} />,
      })}
    />
  );
}
