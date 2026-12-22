import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import ClientInvoices from "@/components/finance/client-invoices";
import CostTraceLinks from "@/components/finance/cost-trace-links";

type Props = { params: Promise<{ projectId: string }> };

/* K6 Client Invoices (Project Manager; Admin views). */
export default function ClientInvoicesPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW, Permission.COST_VIEW]}
      allowedRoles={[Role.PROJECT_MANAGER, Role.SYSTEM_ADMIN]}
      loadingLabel="Loading client invoices..."
      render={({ project, projectId, role, today }) => ({
        title: "Client Invoices",
        description: `${project.name} · milestone invoices and client payments.`,
        notice: "Demo client billing against a demo contract value. Invoices and payments last until you reload; nothing is saved or sent.",
        nav: <CostTraceLinks projectId={projectId} current="client-invoices" />,
        body: <ClientInvoices projectId={projectId} mode={role === Role.PROJECT_MANAGER ? "manage" : "view"} today={today} />,
      })}
    />
  );
}
