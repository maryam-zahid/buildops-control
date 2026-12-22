import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import Payments from "@/components/finance/payments";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* K4 Payments: records of payments made outside the system. */
export default function PaymentsPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.PROCUREMENT_VIEW]}
      loadingLabel="Loading payments..."
      render={({ projectId, role, userName, today }) => ({
        title: "Payments",
        description: "Record payments to suppliers against approved invoices. No bank transfer is made.",
        notice: "Demo payment records. No money is moved and nothing is saved.",
        body: <Payments key={projectId} projectId={projectId} canRecord={role === Role.PROCUREMENT_OFFICER} recorderName={userName} today={today} />,
      })}
    />
  );
}
