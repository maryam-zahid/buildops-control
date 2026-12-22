"use client";

import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import StatusText from "@/components/ui/status-text";
import { LinkButton } from "@/components/ui/button";
import { useCostDemo } from "@/components/demo/demo-project-data-provider";

import { formatNumber, formatSignedNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { boqVersionStatusColors, boqVersionStatusLabels } from "@/demo/boq";

/* B6 BOQ Versions, from the shared demo state of this project. */

export default function BoqVersionsView({ projectId }: { projectId: string }) {
  const { state } = useCostDemo(projectId);
  const pending = state.budgetChanges.filter((change) => change.status === "PENDING");

  if (state.versions.length === 0) {
    return (
      <EmptyState
        title="No approved version yet"
        description={`The BOQ is still a draft (version ${state.version}). It becomes the cost baseline after Approve & Lock on the BOQ screen.`}
      />
    );
  }

  return (
    <div className="space-y-6 desktop:space-y-8">
      <Card className="space-y-5">
        <CardHeader title="Versions" description="Newest first. The locked version is the current cost baseline." />

        <div className="space-y-4 desktop:hidden">
          {state.versions.map((version) => (
            <div key={version.version} className="space-y-1 border-t border-border pt-4 first:border-t-0 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">Version {version.version}</p>
                <StatusText
                  label={boqVersionStatusLabels[version.status]}
                  colorClass={boqVersionStatusColors[version.status]}
                />
              </div>
              <p className="text-sm">
                PKR {formatNumber(version.total)}
                {version.changeFromPrevious !== null && ` (${formatSignedNumber(version.changeFromPrevious)})`}
              </p>
              <p className="break-words text-sm text-muted">
                {version.reason} · {formatDate(version.date)}
              </p>
            </div>
          ))}
        </div>

        <div className="hidden overflow-x-auto desktop:block">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Version</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Total (PKR)</th>
                <th scope="col" className="p-3 text-right">Change (PKR)</th>
                <th scope="col" className="p-3">Reason</th>
                <th scope="col" className="p-3">Approved by</th>
                <th scope="col" className="p-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {state.versions.map((version) => (
                <tr key={version.version} className="border-b border-border last:border-b-0">
                  <td className="p-3 font-medium">v{version.version}</td>
                  <td className="p-3">
                    <StatusText
                      label={boqVersionStatusLabels[version.status]}
                      colorClass={boqVersionStatusColors[version.status]}
                    />
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatNumber(version.total)}</td>
                  <td className="p-3 text-right tabular-nums">
                    {version.changeFromPrevious === null ? "—" : formatSignedNumber(version.changeFromPrevious)}
                  </td>
                  <td className="p-3">{version.reason}</td>
                  <td className="p-3">{version.approvedByName ?? "—"}</td>
                  <td className="whitespace-nowrap p-3">{formatDate(version.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {state.versions
        .filter((version) => version.changes.length > 0)
        .map((version) => (
          <Card key={version.version} className="space-y-5">
            <CardHeader title={`What Changed: v${version.version - 1} → v${version.version}`} />
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Item</th>
                    <th scope="col" className="p-3 text-right">v{version.version - 1} total (PKR)</th>
                    <th scope="col" className="p-3 text-right">v{version.version} total (PKR)</th>
                    <th scope="col" className="p-3 text-right">Difference (PKR)</th>
                    <th scope="col" className="p-3">Budget change</th>
                  </tr>
                </thead>
                <tbody>
                  {version.changes.map((change) => {
                    const difference = change.newTotal - change.previousTotal;

                    return (
                      <tr key={change.itemLabel} className="border-b border-border last:border-b-0">
                        <td className="p-3">{change.itemLabel}</td>
                        <td className="p-3 text-right tabular-nums">{formatNumber(change.previousTotal)}</td>
                        <td className="p-3 text-right tabular-nums">{formatNumber(change.newTotal)}</td>
                        <td className={`p-3 text-right font-semibold tabular-nums ${difference > 0 ? "text-danger" : "text-success"}`}>
                          {formatSignedNumber(difference)}
                        </td>
                        <td className="p-3">{change.budgetChangeCode}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>
        ))}

      {pending.length > 0 && (
        <Card className="flex flex-col gap-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p className="text-sm">
            {pending.length} budget change{pending.length === 1 ? "" : "s"} waiting for approval (
            {pending.map((change) => change.code).join(", ")}). Approval creates version {state.version + 1}.
          </p>
          <LinkButton href={`/dashboard/projects/${projectId}/budget-changes`} variant="secondary" size="small">
            Open Budget Changes
          </LinkButton>
        </Card>
      )}
    </div>
  );
}
