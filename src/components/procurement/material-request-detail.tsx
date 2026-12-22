"use client";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import {
  materialRequestStatusColors,
  materialRequestStatusLabels,
  stockRows,
} from "@/demo/procurement";

/* R3 Material Request detail: items, status steps and history.
   Approved requests lead to a purchase order (R4, next group);
   rejected ones show the Project Manager's reason. */

const steps = ["Pending approval", "Approved", "Ordered"] as const;

export default function MaterialRequestDetail({
  projectId,
  requestId,
  justCreated,
  canCreate,
}: {
  projectId: string;
  requestId: string;
  justCreated: boolean;
  canCreate: boolean;
}) {
  const { state } = useProcurementDemo(projectId);
  const request = state.requests.find((candidate) => candidate.id === requestId);
  const listHref = `/dashboard/procurement/material-requests?project=${projectId}`;

  if (!request) {
    return (
      <div className="space-y-4">
        <EmptyState
          title="Request not found"
          description="Demo requests created in this session are cleared when the page reloads."
        />
        <LinkButton href={listHref} variant="secondary">
          Back to Material Requests
        </LinkButton>
      </div>
    );
  }

  const rows = stockRows(state);
  const currentStep =
    request.status === "PENDING_APPROVAL" ? 0 : request.status === "APPROVED" ? 1 : request.status === "ORDERED" ? 2 : -1;

  const history = [
    request.poCode && { date: request.decidedAt ?? request.date, text: `Ordered on ${request.poCode}` },
    request.decidedAt && {
      date: request.decidedAt,
      text: `${request.status === "REJECTED" ? "Rejected" : "Approved"} by ${request.decidedByName}${request.decisionNote ? `: "${request.decisionNote}"` : ""}`,
    },
    { date: request.date, text: `Submitted by ${request.requestedByName}` },
  ].filter(Boolean) as { date: string; text: string }[];

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        <div className="space-y-1">
          <h2 className="text-2xl font-bold">{request.code}</h2>
          <p className="app-description">Needed by {formatDate(request.neededBy)}</p>
        </div>

        <div className="flex flex-col gap-3 tablet:flex-row">
          <LinkButton href={listHref} variant="secondary">
            Back to Material Requests
          </LinkButton>
          {canCreate && request.status === "REJECTED" && (
            <LinkButton href={`/dashboard/procurement/material-requests/new?project=${projectId}&copy=${request.id}`}>
              Copy to New Request
            </LinkButton>
          )}
          {canCreate && request.status === "APPROVED" && (
            <LinkButton href={`/dashboard/procurement/purchase-orders/new?project=${projectId}&mr=${request.code}`}>
              Create Purchase Order
            </LinkButton>
          )}
          {request.poCode && (
            <LinkButton href={`/dashboard/procurement/purchase-orders/${request.poCode}?project=${projectId}`} variant="secondary">
              View {request.poCode}
            </LinkButton>
          )}
        </div>
      </div>

      <DemoResultMessage
        message={justCreated ? `${request.code} is shown as Pending approval and would notify the Project Manager.` : null}
      />

      {request.status === "PENDING_APPROVAL" && (
        <p className="text-sm text-muted">The Project Manager approves or rejects this request from Approvals.</p>
      )}

      {request.status === "REJECTED" && (
        <Card className="space-y-1 border-danger">
          <p className="font-semibold text-danger">
            Rejected by {request.decidedByName} on {formatDate(request.decidedAt)}
          </p>
          {request.decisionNote && <p className="break-words">&ldquo;{request.decisionNote}&rdquo;</p>}
        </Card>
      )}

      {request.status !== "REJECTED" && (
        <Card>
          <ol className="flex flex-col gap-2 text-sm font-semibold tablet:flex-row tablet:gap-0">
            {steps.map((step, index) => (
              <li
                key={step}
                aria-current={index === currentStep ? "step" : undefined}
                className={`flex-1 border px-4 py-2 first:rounded-t-lg last:rounded-b-lg tablet:first:rounded-l-lg tablet:first:rounded-tr-none tablet:last:rounded-r-lg tablet:last:rounded-bl-none ${
                  index === currentStep
                    ? "border-primary bg-primary text-primary-foreground"
                    : index < currentStep
                      ? "border-border text-success"
                      : "border-border text-muted"
                }`}
              >
                {step}
              </li>
            ))}
          </ol>
        </Card>
      )}

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[2fr_1fr]">
        <Card className="space-y-5">
          <CardHeader title="Items" />
          <div className="overflow-x-auto">
            <table className="app-table w-full text-left text-sm">
              <thead>
                <tr className="border-b border-border">
                  <th scope="col" className="p-3">Material</th>
                  <th scope="col" className="p-3 text-right">Quantity</th>
                  <th scope="col" className="p-3 text-right">Available when requested</th>
                  <th scope="col" className="p-3 text-right">Available now</th>
                </tr>
              </thead>
              <tbody>
                {request.lines.map((line) => {
                  const material = getDemoMaterial(line.materialId);
                  const row = rows.find((candidate) => candidate.material.id === line.materialId);

                  return (
                    <tr key={line.materialId} className="border-b border-border last:border-b-0">
                      <td className="p-3">
                        {material?.name} ({material?.unit})
                      </td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(line.quantity)}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(line.availableAtRequest)}</td>
                      <td className={`p-3 text-right tabular-nums ${row && row.shortBy > 0 ? "font-semibold text-danger" : ""}`}>
                        {formatNumber(row?.available ?? 0)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <dl className="grid grid-cols-2 gap-4 text-sm tablet:grid-cols-3">
            <div>
              <dt className="app-description">Status</dt>
              <dd>
                <StatusText
                  label={materialRequestStatusLabels[request.status]}
                  colorClass={materialRequestStatusColors[request.status]}
                />
              </dd>
            </div>
            <div>
              <dt className="app-description">Requested by</dt>
              <dd>{request.requestedByName}</dd>
            </div>
            <div>
              <dt className="app-description">Requested on</dt>
              <dd>{formatDate(request.date)}</dd>
            </div>
            <div className="col-span-2 tablet:col-span-3">
              <dt className="app-description">Reason</dt>
              <dd>{request.reason ?? "—"}</dd>
            </div>
          </dl>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Status History" />
          <ul className="divide-y divide-border text-sm">
            {history.map((entry) => (
              <li key={entry.text} className="space-y-1 py-3 first:pt-0">
                <p className="text-muted">{formatDate(entry.date)}</p>
                <p className="break-words">{entry.text}</p>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
