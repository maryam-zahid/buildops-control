import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { SupplierInvoiceForm } from "@/components/finance/supplier-invoices";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* K3 Record Supplier Invoice (Procurement / Store Officer). */
export default function NewSupplierInvoicePage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      allowedRoles={[Role.PROCUREMENT_OFFICER]}
      showPicker={false}
      loadingLabel="Loading form..."
      render={({ projectId, userName }) => ({
        title: "Record Supplier Invoice",
        description: "Only matched invoices can be approved by the Project Manager.",
        notice: "Demo form. The invoice is added to this session's demo data only; nothing is saved.",
        backHref: `/dashboard/finance/supplier-invoices?project=${projectId}`,
        backLabel: "Back to Supplier Invoices",
        body: <SupplierInvoiceForm projectId={projectId} recorderName={userName} />,
      })}
    />
  );
}
