import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import StatusText from "@/components/ui/status-text";
import { boqStatusColors, boqStatusLabels } from "@/components/boq/boq-labels";

import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";

import type { BoqVersionSummary } from "@/types/boq-live.types";

/* B2 BOQ Versions (LIVE). v1 locked by the Client is the cost baseline;
   later versions come from approved budget changes. */

export default function BoqVersionsLive({ versions, baselineTotal }: { versions: BoqVersionSummary[]; baselineTotal: number | null }) {
  return (
    <Card>
      <CardHeader title="Versions" description={baselineTotal !== null ? `Cost baseline (v1): ${formatPKR(baselineTotal)}` : "The cost baseline is set when the Client approves and locks the BOQ."} />
      <DataList
        label="BOQ versions"
        rows={versions}
        rowKey={(version) => version.id}
        title={(version) => `Version ${version.versionNumber}`}
        status={(version) => <StatusText label={boqStatusLabels[version.status]} colorClass={boqStatusColors[version.status]} />}
        emptyTitle="No BOQ versions yet"
        emptyDescription="The Project Manager starts the BOQ."
        columns={[
          { key: "version", header: "Version", cell: (version) => <span className="font-semibold">v{version.versionNumber}</span> },
          { key: "status", header: "Status", cell: (version) => <StatusText label={boqStatusLabels[version.status]} colorClass={boqStatusColors[version.status]} /> },
          { key: "total", header: "Total", align: "right", mobile: true, cell: (version) => (version.status === "DRAFT" ? "Draft" : formatPKR(version.total)) },
          {
            key: "change",
            header: "vs v1",
            align: "right",
            mobile: true,
            cell: (version) =>
              baselineTotal === null || version.status === "DRAFT" || version.status === "SUBMITTED" ? "—" : `${version.total - baselineTotal >= 0 ? "+" : ""}${formatPKR(version.total - baselineTotal)}`,
          },
          {
            key: "source",
            header: "Source",
            cell: (version) => (version.changeCode ? `Budget change ${version.changeCode}` : version.versionNumber === 1 ? "Initial BOQ" : ""),
          },
          {
            key: "decision",
            header: "Submitted / decided",
            cell: (version) =>
              [
                version.submittedAt && `Submitted ${formatDate(version.submittedAt)} by ${version.submittedBy}`,
                version.decidedAt && `Decided ${formatDate(version.decidedAt)} by ${version.decidedBy}`,
                version.decisionNote && `Note: ${version.decisionNote}`,
              ]
                .filter(Boolean)
                .join(" · "),
          },
        ]}
      />
    </Card>
  );
}
