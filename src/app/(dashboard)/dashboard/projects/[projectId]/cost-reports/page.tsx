import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import CostReports from "@/components/finance/cost-reports";
import CostTraceLinks from "@/components/finance/cost-trace-links";

type Props = { params: Promise<{ projectId: string }> };

/* K7 Cost Reports (Project Manager and Admin). */
export default function CostReportsPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.COST_VIEW]}
      allowedRoles={[Role.PROJECT_MANAGER, Role.SYSTEM_ADMIN]}
      loadingLabel="Loading cost reports..."
      render={({ project, projectId, today }) => ({
        title: "Cost Reports",
        description: project.name,
        notice: "Demo reports calculated from this session's BOQ, purchase orders, invoices, payments, cost entries and client billing.",
        nav: <CostTraceLinks projectId={projectId} current="cost-reports" />,
        body: <CostReports projectId={projectId} today={today} />,
      })}
    />
  );
}
