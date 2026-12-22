import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { SupplierDetail } from "@/components/purchasing/suppliers";

type Props = {
  params: Promise<{ supplierId: string }>;
  searchParams: Promise<Record<string, string | undefined>>;
};

/* R6 Supplier detail with purchase, invoice and rate history. */
export default function SupplierPage({ params, searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading supplier..."
      render={async ({ projectId }) => {
        const { supplierId } = await params;

        return {
          title: "Supplier",
          notice: "Demo supplier record. Purchase and rate history come from this project's demo data.",
          body: <SupplierDetail key={projectId} projectId={projectId} supplierId={supplierId} />,
        };
      }}
    />
  );
}
