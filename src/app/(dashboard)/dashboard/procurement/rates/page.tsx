import { Suspense } from "react";

import { Permission } from "@/constants/permissions";
import { todayInPakistan } from "@/lib/dates";
import { requirePagePermission } from "@/lib/permissions";
import { hasEffectivePermission } from "@/lib/permission-resolver";
import { getRateLog } from "@/services/rates.service";
import { getSuppliers } from "@/services/suppliers.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import RateLog from "@/components/masters/rate-log";

/* R7 Rate Log (LIVE): Procurement records; PM views. */

async function RatesContent() {
  const user = await requirePagePermission(Permission.PROCUREMENT_VIEW);
  const [log, suppliers, canManage] = await Promise.all([
    getRateLog(),
    getSuppliers(),
    hasEffectivePermission(user.role, Permission.RATE_MANAGE),
  ]);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader title="Rate Log" description="Material rates over time. BOQ rate analysis suggests the latest rate; a locked BOQ is not changed." />
      <RateLog materials={log.materials} entries={log.entries} suppliers={suppliers} canManage={canManage} today={todayInPakistan()} />
    </div>
  );
}

export default function RatesPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading rate log..." />}>
          <RatesContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
