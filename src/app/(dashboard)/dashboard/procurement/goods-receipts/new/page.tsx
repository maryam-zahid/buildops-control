import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { GoodsReceiptForm } from "@/components/purchasing/goods-receipts";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R5 Record Goods Receipt (Procurement / Store Officer only). */
export default function NewGoodsReceiptPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      allowedRoles={[Role.PROCUREMENT_OFFICER]}
      showPicker={false}
      loadingLabel="Loading form..."
      render={({ projectId, query, userName }) => ({
        title: "Record Goods Receipt",
        description: "Accepted + rejected cannot be more than the outstanding quantity on each line.",
        notice: "Demo form. The receipt updates this session's demo PO and stock ledger only; nothing is saved.",
        backHref: `/dashboard/procurement/goods-receipts?project=${projectId}`,
        backLabel: "Back to Goods Receipts",
        body: <GoodsReceiptForm projectId={projectId} initialPo={query.po ?? null} receiverName={userName} />,
      })}
    />
  );
}
