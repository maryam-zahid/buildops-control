import { Suspense } from "react";
import { notFound } from "next/navigation";

import { Permission } from "@/constants/permissions";
import { requirePagePermission } from "@/lib/permissions";
import { getSupplier } from "@/services/suppliers.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import { SupplierProfile } from "@/components/masters/supplier-register";

type Props = { params: Promise<{ supplierId: string }> };

/* R6 Supplier profile (LIVE). Purchase and rate history follow when those modules are live. */

async function SupplierContent({ params }: Props) {
  await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const { supplierId } = await params;
  const supplier = await getSupplier(supplierId);

  if (!supplier) {
    notFound();
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Supplier" description="Supplier profile and the materials it supplies." />
      <SupplierProfile supplier={supplier} />
    </div>
  );
}

export default function SupplierPage({ params }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading supplier..." />}>
          <SupplierContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
