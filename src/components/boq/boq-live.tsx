"use client";

import { useState, useTransition, type ReactNode } from "react";
import { useRouter } from "next/navigation";

import { deleteBoqItemAction } from "@/actions/boq.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormMessage from "@/components/ui/form-message";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import BoqItemForm from "@/components/boq/boq-item-form";
import { boqStatusColors, boqStatusLabels } from "@/components/boq/boq-labels";

import { formatNumber, formatPKR, formatPKRRate } from "@/constants/format";
import { boqPhases } from "@/types/boq.types";

import type { ActionState } from "@/types/action.types";
import type { LiveBoqItem, ProjectBoq } from "@/types/boq-live.types";
import type { MaterialLatestRate } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   K1 BOQ AND BASELINE (LIVE)
   Items grouped by phase with rate analysis and cost. The Project
   Manager edits the draft; everyone else reads.
======================================== */

function ItemRow({ item, canEdit, onEdit, onDelete, busy }: { item: LiveBoqItem; canEdit: boolean; onEdit: () => void; onDelete: () => void; busy: boolean }) {
  return (
    <li className="space-y-2 py-4 first:pt-0">
      <div className="flex flex-col gap-2 tablet:flex-row tablet:items-start tablet:justify-between">
        <div className="min-w-0">
          <p className="font-semibold">
            {item.code} · {item.description}
            {item.missingRate && <span className="ml-2 text-sm font-semibold text-danger">Missing rate</span>}
          </p>
          <p className="text-sm text-muted">
            {item.isLumpSum ? "Lump sum" : `${formatNumber(item.quantity)} ${item.unit}`}
            {item.taskName && ` · Task: ${item.taskName}`}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="font-semibold tabular-nums">{formatPKR(item.total)}</span>
          {canEdit && (
            <>
              <Button type="button" variant="secondary" size="small" onClick={onEdit}>
                Edit
              </Button>
              <Button type="button" variant="ghost" size="small" disabled={busy} onClick={onDelete}>
                Remove
              </Button>
            </>
          )}
        </div>
      </div>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted">Rate analysis</summary>
        <div className="mt-2 space-y-1">
          {item.isLumpSum ? (
            <p>
              Material {formatPKR(item.materialCost)} · Labour {formatPKR(item.labourCost)} · Other {formatPKR(item.otherCost)}
            </p>
          ) : (
            <>
              {item.rateLines.map((line) => (
                <p key={line.id}>
                  {line.materialName}: {line.consumptionPerUnit} {line.materialUnit} × (1 + {line.wastagePercent}%) × {formatPKRRate(line.rate)} = {formatPKRRate(line.lineCost)} per {item.unit}
                </p>
              ))}
              <p>
                Material {formatPKRRate(item.materialPerUnit)} + labour {formatPKRRate(item.labourRate)} + other {formatPKRRate(item.otherRate)} per {item.unit}
              </p>
            </>
          )}
          {item.adjustment !== 0 && (
            <p className="font-medium">
              Approved budget changes: {item.adjustment > 0 ? "+" : ""}
              {formatPKR(item.adjustment)}
            </p>
          )}
        </div>
      </details>
    </li>
  );
}

export default function BoqLive({
  boq,
  materials,
  tasks,
  workflow,
}: {
  boq: ProjectBoq;
  materials: MaterialLatestRate[];
  tasks: { id: string; name: string }[];
  workflow?: ReactNode;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<LiveBoqItem | "new" | null>(null);
  const [deleteState, setDeleteState] = useState<ActionState>(initialState);
  const [deleting, startTransition] = useTransition();
  const current = boq.current;
  const items = current?.items ?? [];
  const phases = [...boqPhases, ...new Set(items.map((item) => item.phase).filter((phase) => !(boqPhases as readonly string[]).includes(phase)))];

  function remove(item: LiveBoqItem) {
    startTransition(async () => {
      const result = await deleteBoqItemAction(boq.project.id, item.id);
      setDeleteState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="BOQ totals"
        statistics={[
          { label: "BOQ Total", value: formatPKR(current?.total ?? 0), description: current ? `Version ${current.versionNumber}` : "No BOQ yet" },
          { label: "Material", value: formatPKR(current?.totals.material ?? 0), description: `${items.length} items` },
          { label: "Labour", value: formatPKR(current?.totals.labour ?? 0), description: "Labour rates × quantity" },
          {
            label: "Cost Baseline",
            value: boq.baselineTotal !== null ? formatPKR(boq.baselineTotal) : "Not approved",
            description: boq.costLocked ? "Client-approved v1" : "Client approves and locks the BOQ",
            tone: boq.costLocked ? "success" : "warning",
          },
        ]}
      />

      <Card>
        <CardHeader
          title={current ? `BOQ Version ${current.versionNumber}` : "BOQ"}
          description={boq.project.clientName ? `Client: ${boq.project.clientName}` : "No client is linked to this project yet."}
          actions={current && <StatusText label={boqStatusLabels[current.status]} colorClass={boqStatusColors[current.status]} />}
        />
        <div className="space-y-4">
          {!current && (
            <p className="text-sm text-muted">
              {boq.isClient ? "The Project Manager is preparing the BOQ. You will see it here once it is submitted for your approval." : "No BOQ yet. The Project Manager starts it by adding the first item."}
            </p>
          )}
          {current?.status === "DRAFT" && current.decisionNote && (
            <div role="status" className="rounded-lg border border-warning/30 bg-warning/10 p-4 text-sm">
              <p className="font-semibold">Changes requested by the Client{current.decidedBy ? ` (${current.decidedBy})` : ""}</p>
              <p>{current.decisionNote}</p>
            </div>
          )}
          {workflow}
        </div>
      </Card>

      {boq.canEdit && editing === null && (
        <div className="flex justify-end">
          <Button type="button" onClick={() => setEditing("new")}>
            Add BOQ Item
          </Button>
        </div>
      )}

      {boq.canEdit && editing !== null && (
        <BoqItemForm
          key={editing === "new" ? "new" : editing.id}
          projectId={boq.project.id}
          item={editing === "new" ? null : editing}
          materials={materials}
          tasks={tasks}
          onDone={() => setEditing(null)}
        />
      )}

      <FormMessage state={deleteState} />

      {phases.map((phase) => {
        const phaseItems = items.filter((item) => item.phase === phase);

        if (phaseItems.length === 0) return null;

        return (
          <Card key={phase}>
            <CardHeader title={phase} description={`${phaseItems.length} items · ${formatPKR(phaseItems.reduce((sum, item) => sum + item.total, 0))}`} />
            <ul className="divide-y divide-border">
              {phaseItems.map((item) => (
                <ItemRow key={item.id} item={item} canEdit={boq.canEdit} busy={deleting} onEdit={() => setEditing(item)} onDelete={() => remove(item)} />
              ))}
            </ul>
          </Card>
        );
      })}
    </div>
  );
}
