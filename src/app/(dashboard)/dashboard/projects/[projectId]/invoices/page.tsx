import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { ProjectDemoPage } from "@/components/layout/demo-page";
import ClientInvoices from "@/components/finance/client-invoices";

type Props = { params: Promise<{ projectId: string }> };

/* CL3 Client: Invoices and Payments (read-only). */
export default function ClientBillingPage({ params }: Props) {
  return (
    <ProjectDemoPage
      params={params}
      permissions={[Permission.PROJECT_VIEW]}
      allowedRoles={[Role.CLIENT, Role.PROJECT_MANAGER, Role.SYSTEM_ADMIN]}
      loadingLabel="Loading invoices..."
      render={({ project, projectId, today }) => ({
        title: "Invoices and Payments",
        description: `${project.name} · milestone invoices from the contractor and your recorded payments.`,
        notice: "Demo invoices and payments. This page is read-only.",
        body: <ClientInvoices projectId={projectId} mode="client" today={today} />,
      })}
    />
  );
}
