"use client";

import { useState } from "react";

import { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { rateChangePercent } from "@/lib/stock";
import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";
import { demoInvoiceMismatches, demoIssuedPurchaseOrders, stockRows } from "@/demo/procurement";

import type { ProjectOption } from "@/lib/procurement-projects";

/* ========================================
   PROCUREMENT DASHBOARD (R1)
   Shortages, approved requests without a PO, issued POs (late in
   red), invoice mismatches and rate alerts for one project.
   Stock and requests come from the shared project demo state.
======================================== */

const daysLate = (expectedOn: string, today: string) =>
  Math.round((Date.parse(today) - Date.parse(expectedOn)) / 86_400_000);

export default function ProcurementOverview({
  projects,
  today,
}: {
  projects: ProjectOption[];
  today: string;
}) {
  const [projectId, setProjectId] = useState(projects[0]?.id ?? "");
  const { state } = useProcurementDemo(projectId);

  const rows = stockRows(state);
  const shortages = rows.filter((row) => row.shortBy > 0);
  const approvedWithoutPo = state.requests.filter((request) => request.status === "APPROVED" && !request.poCode);
  const late = demoIssuedPurchaseOrders.filter((order) => daysLate(order.expectedOn, today) > 0);
  const rateAlerts = demoMaterials
    .map((material) => ({ material, change: rateChangePercent(material.previousRate, material.rate) }))
    .filter((alert) => alert.change !== 0)
    .sort((a, b) => Math.abs(b.change) - Math.abs(a.change))
    .slice(0, 4);

  const query = `?project=${projectId}`;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <DemoDataNotice />

      {projects.length > 1 && (
        <div className="min-w-0 space-y-2 tablet:max-w-md">
          <label htmlFor="overview-project" className="app-label">
            Project
          </label>
          <select
            id="overview-project"
            value={projectId}
            onChange={(event) => setProjectId(event.target.value)}
            className="app-input"
          >
            {projects.map((project) => (
              <option key={project.id} value={project.id}>
                {project.name}
              </option>
            ))}
          </select>
        </div>
      )}

      <StatGrid
        label="Procurement overview"
        statistics={[
          { label: "Material Shortages", value: shortages.length, description: "Below the next 7 days' need", tone: shortages.length > 0 ? "danger" : "success" },
          { label: "Approved MRs without PO", value: approvedWithoutPo.length, description: "Ready for a purchase order", tone: "warning" },
          { label: "Issued POs", value: demoIssuedPurchaseOrders.length, description: `${late.length} past the expected date` },
          { label: "Invoice Mismatches", value: demoInvoiceMismatches.length, description: "Held from approval", tone: "danger" },
        ]}
      />

      <div className="grid grid-cols-1 gap-6 desktop:grid-cols-2">
        <Card className="space-y-4">
          <CardHeader
            title="Shortages"
            description="Available stock is lower than what upcoming tasks need in the next 7 days."
            actions={
              <LinkButton href={`/dashboard/procurement/stock${query}`} variant="secondary" size="small">
                Open Stock
              </LinkButton>
            }
          />
          {shortages.length === 0 ? (
            <p className="app-description">Stock covers the next 7 days.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {shortages.map((row) => (
                <li key={row.material.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <span>
                    <span className="font-semibold">{row.material.name}</span>
                    <span className="block text-muted">
                      Available {formatNumber(row.available)} · needed {formatNumber(row.need)} {row.material.unit}
                    </span>
                  </span>
                  <span className="shrink-0 font-semibold text-danger tabular-nums">
                    Short {formatNumber(row.shortBy)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-4">
          <CardHeader
            title="Approved Requests without PO"
            actions={
              <LinkButton href={`/dashboard/procurement/material-requests${query}`} variant="secondary" size="small">
                Open Requests
              </LinkButton>
            }
          />
          {approvedWithoutPo.length === 0 ? (
            <p className="app-description">No approved requests are waiting for a purchase order.</p>
          ) : (
            <ul className="divide-y divide-border text-sm">
              {approvedWithoutPo.map((request) => (
                <li key={request.id} className="flex flex-col gap-2 py-3 first:pt-0 tablet:flex-row tablet:items-center tablet:justify-between">
                  <span>
                    <span className="font-semibold">{request.code}</span> · needed by {formatDate(request.neededBy)}
                    <span className="block text-muted">
                      {request.lines
                        .map((line) => {
                          const material = getDemoMaterial(line.materialId);
                          return `${material?.name} ${formatNumber(line.quantity)} ${material?.unit}`;
                        })
                        .join(", ")}
                    </span>
                  </span>
                  <LinkButton
                    href={`/dashboard/procurement/material-requests/${request.id}${query}`}
                    variant="secondary"
                    size="small"
                  >
                    View
                  </LinkButton>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Issued Purchase Orders" description="The Purchase Orders screen is added in the next group." />
          <ul className="divide-y divide-border text-sm">
            {demoIssuedPurchaseOrders.map((order) => {
              const lateBy = daysLate(order.expectedOn, today);

              return (
                <li key={order.code} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                  <span>
                    <span className="font-semibold">{order.code}</span> · {order.supplier}
                    <span className={`block ${lateBy > 0 ? "font-semibold text-danger" : "text-muted"}`}>
                      Expected {formatDate(order.expectedOn)}
                      {lateBy > 0 && ` · ${lateBy} day${lateBy === 1 ? "" : "s"} late`}
                    </span>
                  </span>
                  <StatusText
                    label={order.status === "ISSUED" ? "Issued" : "Partially received"}
                    colorClass={order.status === "ISSUED" ? "text-info" : "text-warning"}
                  />
                </li>
              );
            })}
          </ul>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Invoice Mismatches" />
          <ul className="divide-y divide-border text-sm">
            {demoInvoiceMismatches.map((invoice) => (
              <li key={invoice.code} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                <span>
                  <span className="font-semibold">{invoice.code}</span> · {invoice.supplier}
                </span>
                <span className="font-semibold text-danger">{invoice.result}</span>
              </li>
            ))}
          </ul>
        </Card>

        <Card className="space-y-4">
          <CardHeader title="Recent Rate Alerts" description="Change between the last two Rate Log entries." />
          <ul className="divide-y divide-border text-sm">
            {rateAlerts.map(({ material, change }) => (
              <li key={material.id} className="flex items-start justify-between gap-3 py-3 first:pt-0">
                <span>
                  <span className="font-semibold">{material.name}</span>
                  <span className="block text-muted">
                    PKR {formatNumber(material.previousRate)} → PKR {formatNumber(material.rate)} per {material.unit}
                  </span>
                </span>
                <span className={`font-semibold tabular-nums ${change > 10 ? "text-danger" : ""}`}>
                  {change > 0 ? "+" : ""}
                  {change}%
                </span>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}
