import { Suspense } from "react";

import { Permission } from "@/constants/permissions";
import { requirePagePermission } from "@/lib/permissions";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { getActiveMaterialOptions, getSuppliers } from "@/services/suppliers.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import { SupplierRegister } from "@/components/masters/supplier-register";

/* R6 Suppliers: company-wide supplier register (LIVE). */

async function SuppliersContent() {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const [suppliers, materials, canManage] = await Promise.all([
    getSuppliers(),
    getActiveMaterialOptions(),
    hasEffectivePermission(user.role, Permission.SUPPLIER_MANAGE),
  ]);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Suppliers" description="One supplier register for the whole company, with the materials each supplier supplies." />
      <SupplierRegister suppliers={suppliers} materials={materials} canManage={canManage} />
    </div>
  );
}

export default function SuppliersPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading suppliers..." />}>
          <SuppliersContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
