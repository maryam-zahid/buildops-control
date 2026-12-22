import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { LinkButton } from "@/components/ui/button";
import { GoodsReceiptsList } from "@/components/purchasing/goods-receipts";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R5 Goods Receipts (demo data, real project access). */
export default function GoodsReceiptsPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading goods receipts..."
      render={({ projectId, role, query }) => ({
        title: "Goods Receipts",
        description: "Deliveries checked against purchase orders. Accepted quantities are added to stock.",
        notice: "Demo receipts, shared with Purchase Orders, Stock and the three-way match until you reload. Nothing is saved.",
        actions:
          role === Role.PROCUREMENT_OFFICER ? (
            <LinkButton href={`/dashboard/procurement/goods-receipts/new?project=${projectId}`}>Record Goods Receipt</LinkButton>
          ) : undefined,
        body: <GoodsReceiptsList key={projectId} projectId={projectId} justCreated={query.created ?? null} />,
      })}
    />
  );
}
