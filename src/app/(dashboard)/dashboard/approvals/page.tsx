import { Role } from "@/generated/prisma/enums";
import { Permission } from "@/constants/permissions";
import { PickerDemoPage } from "@/components/layout/demo-page";
import Approvals from "@/components/finance/approvals";

type Props = { searchParams: Promise<Record<string, string | undefined>> };

/* P9 Approvals inbox (Project Manager decides; Admin views). */
export default function ApprovalsPage({ searchParams }: Props) {
  return (
    <PickerDemoPage
      searchParams={searchParams}
      permissions={[Permission.APPROVAL_VIEW]}
      loadingLabel="Loading approvals..."
      render={({ projectId, role, userName }) => ({
        title: "Approvals",
        description: "Material requests, matched supplier invoices, budget changes and drawing versions waiting for the Project Manager.",
        notice: "Demo approvals. Decisions update the project's demo data on every related screen until you reload. Nothing is saved.",
        body: <Approvals key={projectId} projectId={projectId} canDecide={role === Role.PROJECT_MANAGER} deciderName={userName} />,
      })}
    />
  );
}
