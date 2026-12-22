"use client";

import { useState } from "react";

import { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { formatDate } from "@/constants/project";
import { getDemoMaterial } from "@/demo/materials";
import { materialRequestStatusColors, materialRequestStatusLabels } from "@/demo/procurement";

import type { MaterialRequestStatus } from "@/types/procurement.types";

/* R3 Material Requests list (shared project demo state). */

const statuses: MaterialRequestStatus[] = ["PENDING_APPROVAL", "APPROVED", "ORDERED", "REJECTED"];

export default function MaterialRequestsList({ projectId }: { projectId: string }) {
  const { state } = useProcurementDemo(projectId);
  const [status, setStatus] = useState<MaterialRequestStatus | "ALL">("ALL");
  const [search, setSearch] = useState("");

  const requests = state.requests;
  const count = (value: MaterialRequestStatus) => requests.filter((request) => request.status === value).length;

  const filtered = requests.filter((request) => {
    const term = search.trim().toLowerCase();
    const materials = request.lines.map((line) => getDemoMaterial(line.materialId)?.name ?? "").join(" ");

    return (
      (status === "ALL" || request.status === status) &&
      (!term || `${request.code} ${materials}`.toLowerCase().includes(term))
    );
  });

  const detailHref = (id: string) => `/dashboard/procurement/material-requests/${id}?project=${projectId}`;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Material request statistics"
        statistics={[
          { label: "Pending Approval", value: count("PENDING_APPROVAL"), description: "Waiting for the Project Manager", tone: "warning" },
          { label: "Approved", value: count("APPROVED"), description: "Ready for a purchase order", tone: "success" },
          { label: "Ordered", value: count("ORDERED"), description: "Purchase order issued" },
          { label: "Rejected", value: count("REJECTED"), description: "Reason shown on the request", tone: "danger" },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${requests.length} requests`}
        canReset={status !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setSearch("");
        }}
      >
        <div className="min-w-0 space-y-2">
          <label htmlFor="mr-status" className="app-label">
            Status
          </label>
          <select
            id="mr-status"
            value={status}
            onChange={(event) => setStatus(event.target.value as MaterialRequestStatus | "ALL")}
            className="app-input"
          >
            <option value="ALL">All statuses</option>
            {statuses.map((value) => (
              <option key={value} value={value}>
                {materialRequestStatusLabels[value]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="mr-search" className="app-label">
            Search
          </label>
          <input
            id="mr-search"
            type="search"
            placeholder="MR number or material"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="app-input"
          />
        </div>
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState title="No matching requests" description="Try another status or search term." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filtered.map((request) => (
              <Card key={request.id} className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{request.code}</h3>
                  <StatusText
                    label={materialRequestStatusLabels[request.status]}
                    colorClass={materialRequestStatusColors[request.status]}
                  />
                </div>
                <p className="text-sm text-muted">
                  {request.lines.length} item{request.lines.length === 1 ? "" : "s"} · needed by {formatDate(request.neededBy)}
                </p>
                <LinkButton href={detailHref(request.id)} variant="secondary" size="small">
                  View
                </LinkButton>
              </Card>
            ))}
          </div>

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">MR</th>
                    <th scope="col" className="p-3">Date</th>
                    <th scope="col" className="p-3">Materials</th>
                    <th scope="col" className="p-3">Needed by</th>
                    <th scope="col" className="p-3">Requested by</th>
                    <th scope="col" className="p-3">Status</th>
                    <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((request) => (
                    <tr key={request.id} className="border-b border-border last:border-b-0">
                      <td className="whitespace-nowrap p-3 font-semibold">{request.code}</td>
                      <td className="whitespace-nowrap p-3">{formatDate(request.date)}</td>
                      <td className="p-3">
                        {request.lines.map((line) => getDemoMaterial(line.materialId)?.name).join(", ")}
                      </td>
                      <td className="whitespace-nowrap p-3">{formatDate(request.neededBy)}</td>
                      <td className="p-3">{request.requestedByName}</td>
                      <td className="p-3">
                        <StatusText
                          label={materialRequestStatusLabels[request.status]}
                          colorClass={materialRequestStatusColors[request.status]}
                        />
                      </td>
                      <td className="p-3">
                        <LinkButton href={detailHref(request.id)} variant="secondary" size="small">
                          View
                        </LinkButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
