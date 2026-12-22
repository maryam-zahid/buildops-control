import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import EquipmentRegister from "@/components/purchasing/equipment-register";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R8 Equipment Register (demo data). */
export default function EquipmentPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading equipment..."
      render={({ projectId, role, userName }) => ({
        title: "Equipment Register",
        description: "Owned and rented equipment, allocations to tasks and repairs.",
        notice: "Demo equipment register, used by Task Readiness until you reload. Nothing is saved.",
        body: <EquipmentRegister key={projectId} projectId={projectId} canManage={role === Role.PROCUREMENT_OFFICER} userName={userName} />,
      })}
    />
  );
}
