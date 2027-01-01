import { Suspense } from "react";

import { Permission } from "@/constants/permissions";
import { requirePagePermission } from "@/lib/permissions";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { getMaterials } from "@/services/materials.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import MaterialCatalogue from "@/components/masters/material-catalogue";

/* Module 4: company-wide material catalogue (LIVE). */

async function MaterialsContent() {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const [materials, canManage] = await Promise.all([
    getMaterials(),
    hasEffectivePermission(user.role, Permission.MATERIAL_MANAGE),
  ]);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Materials"
        description="One material list for the whole company. Projects use these materials in their BOQ, requests and orders."
      />
      <MaterialCatalogue materials={materials} canManage={canManage} />
    </div>
  );
}

export default function MaterialsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading materials..." />}>
          <MaterialsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
