import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import { SuppliersList } from "@/components/purchasing/suppliers";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R6 Suppliers (demo data). */
export default function SuppliersPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading suppliers..."
      render={({ projectId, role }) => ({
        title: "Suppliers",
        description: "Supplier register with purchase and rate history.",
        notice: "Demo supplier register. Added or edited suppliers last until you reload; nothing is saved.",
        body: <SuppliersList key={projectId} projectId={projectId} canManage={role === Role.PROCUREMENT_OFFICER} />,
      })}
    />
  );
}
