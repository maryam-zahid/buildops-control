import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import PurchaseOrderForm from "@/components/purchasing/purchase-order-form";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R4 New Purchase Order (Procurement / Store Officer only). */
export default function NewPurchaseOrderPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      allowedRoles={[Role.PROCUREMENT_OFFICER]}
      showPicker={false}
      loadingLabel="Loading form..."
      render={({ projectId, query, userName }) => ({
        title: "New Purchase Order",
        description: "Created as a Draft; issue it from the PO page.",
        notice: "Demo form. The order is added to this session's demo data only; nothing is saved or sent to the supplier.",
        backHref: `/dashboard/procurement/purchase-orders?project=${projectId}`,
        backLabel: "Back to Purchase Orders",
        body: <PurchaseOrderForm projectId={projectId} mrCode={query.mr ?? null} creatorName={userName} />,
      })}
    />
  );
}
