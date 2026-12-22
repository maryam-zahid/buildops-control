import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { SupplierInvoiceDetail } from "@/components/finance/supplier-invoices";

type Props = { params: Promise<{ invoiceId: string }>; searchParams: Promise<Record<string, string | undefined>> };

/* K3 Supplier Invoice: per-line three-way match and Void dialog. */
export default function SupplierInvoicePage({ params, searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      showPicker={false}
      loadingLabel="Loading invoice..."
      render={async ({ projectId, role, query }) => {
        const { invoiceId } = await params;

        return {
          title: "Supplier Invoice",
          notice: "Demo invoice and match result. Void changes this session's demo data only.",
          body: <SupplierInvoiceDetail projectId={projectId} code={decodeURIComponent(invoiceId)} canVoid={role === Role.PROCUREMENT_OFFICER} justCreated={query.created === "1"} />,
        };
      }}
    />
  );
}
