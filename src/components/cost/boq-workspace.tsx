"use client";

import { Fragment, useMemo, useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import ConfirmationDialog from "@/components/ui/confirmation-dialog";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import BoqItemEditor from "@/components/cost/boq-item-editor";

import { calculateItemCost, isMissingRate, sumCosts } from "@/lib/boq";
import { formatNumber, formatPKRMillions, formatSignedNumber } from "@/constants/format";
import { boqVersionStatusColors, boqVersionStatusLabels } from "@/demo/boq";
import { lockBoq, saveBoqItem } from "@/demo/cost-state";
import { useCostDemo } from "@/components/demo/demo-project-data-provider";

import { boqPhases, type BoqItem, type BoqPhase } from "@/types/boq.types";

/* ========================================
   BOQ WORKSPACE (K1, B2, B5)
   Draft BOQ: add and edit items, then Approve & Lock.
   Locked BOQ: read-only; changes go through Budget Changes.
   Uses the shared project demo state, so Estimated Cost, Versions
   and Budget Changes show the same BOQ. A reload restores it.
======================================== */

type BoqWorkspaceProps = {
  projectId: string;
  canEdit: boolean;
  approverName: string;
};

export default function BoqWorkspace({ projectId, canEdit, approverName }: BoqWorkspaceProps) {
  const { state, update, showDraftStage, resetToBaseline } = useCostDemo(projectId);
  const items = state.items;
  const locked = state.stage === "LOCKED";
  const [editing, setEditing] = useState<BoqItem | "new" | null>(null);
  const [lockOpen, setLockOpen] = useState(false);
  const [phaseFilter, setPhaseFilter] = useState<BoqPhase | "ALL">("ALL");
  const [search, setSearch] = useState("");
  const [result, setResult] = useState<string | null>(null);

  const costs = useMemo(
    () => new Map(items.map((item) => [item.id, calculateItemCost(item)])),
    [items]
  );
  const totals = sumCosts([...costs.values()]);
  const missing = items.filter(isMissingRate);
  const editable = canEdit && !locked;

  const filtered = items.filter((item) => {
    const term = search.trim().toLowerCase();

    return (
      (phaseFilter === "ALL" || item.phase === phaseFilter) &&
      (!term || `${item.code} ${item.description}`.toLowerCase().includes(term))
    );
  });

  const status = locked ? "LOCKED" : "DRAFT";

  if (editing) {
    const current = editing === "new" ? null : editing;

    return (
      <div className="min-w-0 space-y-6">
        <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
          <div className="space-y-2">
            <h2 className="app-section-title">
              {current ? `Edit BOQ Item ${current.code}` : "New BOQ Item"}
            </h2>
            <p className="app-description">Version {state.version} (draft)</p>
          </div>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setEditing(null)}
          >
            Back to BOQ
          </Button>
        </div>

        <BoqItemEditor
          item={current}
          takenCodes={items.filter((item) => item.id !== current?.id).map((item) => item.code)}
          boqTotalWithoutItem={totals.total - (current ? costs.get(current.id)?.total ?? 0 : 0)}
          onCancel={() => setEditing(null)}
          onSave={(saved) => {
            update((currentState) => saveBoqItem(currentState, saved));
            setEditing(null);
            setResult(`${saved.code} is shown in the BOQ with its calculated cost.`);
          }}
        />
      </div>
    );
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        <p className="text-sm">
          Version {state.version} ·{" "}
          <StatusText
            label={boqVersionStatusLabels[status]}
            colorClass={boqVersionStatusColors[status]}
          />
        </p>

        <div className="flex flex-col gap-3 tablet:flex-row">
          {editable && (
            <>
              <Button type="button" variant="secondary" onClick={() => setEditing("new")}>
                Add Item
              </Button>
              <Button
                type="button"
                disabled={missing.length > 0}
                onClick={() => setLockOpen(true)}
              >
                Approve &amp; Lock
              </Button>
            </>
          )}

          {locked && canEdit && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                showDraftStage();
                setResult("The demo now shows the BOQ before its first approval (version 1 draft).");
              }}
            >
              Show Draft Stage
            </Button>
          )}

          {!locked && canEdit && (
            <Button
              type="button"
              variant="secondary"
              onClick={() => {
                resetToBaseline();
                setResult("The demo is back at the locked baseline.");
              }}
            >
              Restore Locked Baseline
            </Button>
          )}

          {locked && (
            <LinkButton href={`/dashboard/projects/${projectId}/budget-changes`}>
              Request Budget Change
            </LinkButton>
          )}
        </div>
      </div>

      <DemoResultMessage message={result} />

      {editable && missing.length > 0 && (
        <p className="text-sm text-danger">
          Approve &amp; Lock is available after every item has a rate:{" "}
          {missing.map((item) => item.code).join(", ")}.
        </p>
      )}

      <StatGrid
        label="BOQ summary"
        statistics={[
          {
            label: "Status",
            value: boqVersionStatusLabels[status],
            description: locked ? "Changes need a budget change request" : "Items can still be edited",
            tone: locked ? "success" : "warning",
          },
          { label: "Items", value: items.length, description: `Across ${new Set(items.map((item) => item.phase)).size} phases` },
          { label: "Total", value: formatPKRMillions(totals.total), description: "Material, labour and other" },
          {
            label: "Missing Rates",
            value: missing.length,
            description: "Items without any rate",
            tone: missing.length > 0 ? "danger" : "success",
          },
        ]}
      />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${items.length} items`}
        canReset={phaseFilter !== "ALL" || search !== ""}
        onReset={() => {
          setPhaseFilter("ALL");
          setSearch("");
        }}
      >
        <div className="min-w-0 space-y-2">
          <label htmlFor="boq-phase" className="app-label">
            Phase
          </label>
          <select
            id="boq-phase"
            value={phaseFilter}
            onChange={(event) => setPhaseFilter(event.target.value as BoqPhase | "ALL")}
            className="app-input"
          >
            <option value="ALL">All phases</option>
            {boqPhases.map((phase) => (
              <option key={phase} value={phase}>
                {phase}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="boq-search" className="app-label">
            Search
          </label>
          <input
            id="boq-search"
            type="search"
            placeholder="Code or description"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="app-input"
          />
        </div>
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState title="No matching items" description="Try another phase or search term." />
      ) : (
        <>
          {/* Mobile and tablet: cards */}
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filtered.map((item) => {
              const cost = costs.get(item.id)!;

              return (
                <Card key={item.id} className="space-y-2">
                  <div className="flex items-start justify-between gap-3">
                    <h3 className="font-semibold">{item.code}</h3>
                    <span className="text-xs text-muted">{item.phase}</span>
                  </div>
                  <p className="break-words text-sm">{item.description}</p>
                  <p className="text-sm text-muted">
                    {item.isLumpSum ? "Lump sum" : `${formatNumber(item.quantity)} ${item.unit}`} · PKR{" "}
                    {formatNumber(cost.total)}
                  </p>
                  {isMissingRate(item) && <p className="text-sm text-danger">Rate missing</p>}
                  {editable && (
                    <Button type="button" variant="secondary" size="small" onClick={() => setEditing(item)}>
                      Edit
                    </Button>
                  )}
                </Card>
              );
            })}
          </div>

          {/* Desktop: table grouped by phase */}
          <Card className="hidden desktop:block">
            <CardHeader
              title="BOQ Items"
              description={
                locked
                  ? "Editing is closed after locking; changes go through Budget Change Requests."
                  : "Costs are calculated from each item's rate analysis or lump-sum amount."
              }
            />
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Code</th>
                    <th scope="col" className="p-3">Description</th>
                    <th scope="col" className="p-3">Unit</th>
                    <th scope="col" className="p-3 text-right">Qty</th>
                    <th scope="col" className="p-3 text-right">Material (PKR)</th>
                    <th scope="col" className="p-3 text-right">Labour (PKR)</th>
                    <th scope="col" className="p-3 text-right">Other (PKR)</th>
                    <th scope="col" className="p-3 text-right">Total (PKR)</th>
                    {editable && <th scope="col" className="p-3"><span className="sr-only">Actions</span></th>}
                  </tr>
                </thead>
                <tbody>
                  {boqPhases.map((phase) => {
                    const phaseItems = filtered.filter((item) => item.phase === phase);

                    if (phaseItems.length === 0) {
                      return null;
                    }

                    return (
                      <Fragment key={phase}>
                        <tr className="border-b border-border bg-surface-hover/60">
                          <th scope="rowgroup" colSpan={editable ? 9 : 8} className="p-3 font-semibold">
                            {phase}
                          </th>
                        </tr>
                        {phaseItems.map((item) => {
                          const cost = costs.get(item.id)!;

                          return (
                            <tr key={item.id} className="border-b border-border last:border-b-0">
                              <td className="whitespace-nowrap p-3 font-medium">{item.code}</td>
                              <td className="p-3">
                                {item.description}
                                {isMissingRate(item) && (
                                  <span className="block text-xs font-semibold text-danger">Rate missing</span>
                                )}
                              </td>
                              <td className="p-3">{item.unit}</td>
                              <td className="p-3 text-right tabular-nums">{formatNumber(item.quantity)}</td>
                              <td className="p-3 text-right tabular-nums">{formatNumber(cost.materialCost)}</td>
                              <td className="p-3 text-right tabular-nums">{formatNumber(cost.labourCost)}</td>
                              <td className="p-3 text-right tabular-nums">{formatNumber(cost.otherCost)}</td>
                              <td className="p-3 text-right font-semibold tabular-nums">
                                {formatNumber(cost.total)}
                                {cost.adjustment !== 0 && (
                                  <span className="block text-xs font-normal text-muted">
                                    incl. {formatSignedNumber(cost.adjustment)} approved change
                                  </span>
                                )}
                              </td>
                              {editable && (
                                <td className="p-3">
                                  <Button type="button" variant="ghost" size="small" onClick={() => setEditing(item)}>
                                    Edit
                                  </Button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </Fragment>
                    );
                  })}
                  <tr className="border-t-2 border-border font-bold">
                    <td className="p-3" colSpan={4}>Total</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(totals.material)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(totals.labour)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(totals.other)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(totals.total)}</td>
                    {editable && <td className="p-3" />}
                  </tr>
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      <ConfirmationDialog
        open={lockOpen}
        title={`Approve and lock version ${state.version}?`}
        description={`${items.length} items, total ${formatPKRMillions(totals.total)}. After locking, items cannot be edited; changes are made only through Budget Change Requests, and each approved change creates a new version.`}
        confirmLabel="Approve and Lock"
        onCancel={() => setLockOpen(false)}
        onConfirm={() => {
          setLockOpen(false);
          update((currentState) => lockBoq(currentState, approverName, new Date().toISOString().slice(0, 10)));
          setResult(`Version ${state.version} is shown as locked and becomes the cost baseline in this demo.`);
        }}
      />
    </div>
  );
}
