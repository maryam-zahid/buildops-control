import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { LinkButton } from "@/components/ui/button";
import { SupplierInvoicesList } from "@/components/finance/supplier-invoices";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* K3 Supplier Invoices with three-way match (demo data). */
export default function SupplierInvoicesPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading supplier invoices..."
      render={({ projectId, role }) => ({
        title: "Supplier Invoices",
        description: "Each invoice is matched against its purchase order and goods receipts.",
        notice: "Demo invoices, shared with Purchase Orders, Goods Receipts, Approvals and Payments until you reload. Nothing is saved.",
        actions:
          role === Role.PROCUREMENT_OFFICER ? (
            <LinkButton href={`/dashboard/finance/supplier-invoices/new?project=${projectId}`}>Record Invoice</LinkButton>
          ) : undefined,
        body: <SupplierInvoicesList key={projectId} projectId={projectId} created={null} />,
      })}
    />
  );
}
