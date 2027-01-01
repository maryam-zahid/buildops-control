import { Suspense } from "react";

import { Permission } from "@/constants/permissions";
import { requirePagePermission } from "@/lib/permissions";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { getEquipmentList } from "@/services/equipment.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import { EquipmentRegister } from "@/components/masters/equipment-register";

/* R8 Equipment Register: company-wide (LIVE). */

async function EquipmentContent() {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const [equipment, canManage] = await Promise.all([
    getEquipmentList(),
    hasEffectivePermission(user.role, Permission.EQUIPMENT_MANAGE),
  ]);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Equipment Register" description="Owned and rented equipment for the whole company, with breakdowns and repairs." />
      <EquipmentRegister equipment={equipment} canManage={canManage} />
    </div>
  );
}

export default function EquipmentPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading equipment..." />}>
          <EquipmentContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
