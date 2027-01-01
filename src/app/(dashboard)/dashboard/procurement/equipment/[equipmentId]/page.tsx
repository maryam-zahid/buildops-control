import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Permission } from "@/constants/permissions";
import { requirePagePermission } from "@/lib/permissions";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { getEquipmentDetail } from "@/services/equipment.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import { EquipmentProfile } from "@/components/masters/equipment-register";

type Props = { params: Promise<{ equipmentId: string }> };

/* R8 Equipment detail: status, breakdowns, repairs and history (LIVE). */

async function EquipmentDetailContent({ params }: Props) {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const { equipmentId } = await params;
  const [equipment, canManage] = await Promise.all([
    getEquipmentDetail(equipmentId),
    hasEffectivePermission(user.role, Permission.EQUIPMENT_MANAGE),
  ]);

  if (!equipment) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Equipment" description="Register record with breakdown and repair history." />
      <EquipmentProfile equipment={equipment} canManage={canManage} />
    </div>
  );
}

export default function EquipmentDetailPage({ params }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading equipment..." />}>
          <EquipmentDetailContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
