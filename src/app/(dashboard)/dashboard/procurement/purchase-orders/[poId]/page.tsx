import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import PurchaseOrderDetail from "@/components/purchasing/purchase-order-detail";

type Props = {
  params: Promise<{ poId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

/* R4 Purchase Order detail with status transitions and print preview. */
export default function PurchaseOrderPage({ params, searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      showPicker={false}
      loadingLabel="Loading purchase order..."
      render={async ({ projectId, projects, role, query, today }) => {
        const { poId } = await params;

        return {
          title: "Purchase Order",
          notice: "Demo purchase order. Issue, cancel and receipts change this session's demo data only; nothing is sent to the supplier.",
          body: (
            <PurchaseOrderDetail
              projectId={projectId}
              code={decodeURIComponent(poId)}
              canManage={role === Role.PROCUREMENT_OFFICER}
              justCreated={query.created === "1"}
              today={today}
              projectName={projects.find((project) => project.id === projectId)?.name ?? ""}
            />
          ),
        };
      }}
    />
  );
}
