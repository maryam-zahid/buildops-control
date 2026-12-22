import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import RateLog from "@/components/purchasing/rate-log";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* R7 Rate Log (Procurement records; PM views). */
export default function RatesPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading rate log..."
      render={({ projectId, role, userName, query }) => ({
        title: "Rate Log",
        description: "Material rates over time. New purchase order lines suggest the latest rate.",
        notice: "Demo rate log, used by Purchase Orders, rate alerts and cost reports until you reload. The locked BOQ is not changed. Nothing is saved.",
        body: (
          <RateLog
            key={projectId}
            projectId={projectId}
            canManage={role === Role.PROCUREMENT_OFFICER}
            recorderName={userName}
            initialMaterialId={query.material ?? null}
          />
        ),
      })}
    />
  );
}
