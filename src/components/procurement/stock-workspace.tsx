"use client";

import { useMemo, useState } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";
import FormDialog from "@/components/ui/form-dialog";
import FormField from "@/components/ui/form-field";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { validateMovement, type StockMovementType } from "@/lib/stock";
import { formatNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { demoMaterials } from "@/demo/materials";
import {
  addMovement,
  demoStockTasks,
  stockMovementColors,
  stockMovementLabels,
  stockRows,
} from "@/demo/procurement";

/* ========================================
   STOCK (R2)
   Ledger totals per material, Issue / Return / Wastage dialogs,
   opening stock once per material, and a ledger per material.
   Shared project demo state: the dashboard and material requests
   see the same available stock. Nothing is saved.
======================================== */

type MovementKind = Extract<StockMovementType, "ISSUED" | "RETURNED" | "WASTED">;

const kindLabels: Record<MovementKind, string> = {
  ISSUED: "Issue",
  RETURNED: "Return",
  WASTED: "Wastage",
};

type DialogValues = {
  kind: MovementKind;
  materialId: string;
  taskName: string;
  quantity: string;
  note: string;
};

type StockWorkspaceProps = {
  projectId: string;
  canRecord: boolean;
  recorderName: string;
  initialMaterialId: string | null;
};

export default function StockWorkspace({
  projectId,
  canRecord,
  recorderName,
  initialMaterialId,
}: StockWorkspaceProps) {
  const { state, update } = useProcurementDemo(projectId);
  const rows = useMemo(() => stockRows(state), [state]);

  const [ledgerId, setLedgerId] = useState<string | null>(
    demoMaterials.some((material) => material.id === initialMaterialId) ? initialMaterialId : null
  );
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("ALL");
  const [lowOnly, setLowOnly] = useState(false);
  const [result, setResult] = useState<string | null>(null);

  const [dialog, setDialog] = useState<DialogValues | null>(null);
  const [dialogErrors, setDialogErrors] = useState<Record<string, string>>({});

  const [openingOpen, setOpeningOpen] = useState(false);
  const [openingValues, setOpeningValues] = useState<Record<string, string>>({});
  const [openingError, setOpeningError] = useState<string | null>(null);

  const categories = [...new Set(demoMaterials.map((material) => material.category))];
  const hasOpening = (materialId: string) =>
    state.movements.some((movement) => movement.materialId === materialId && movement.type === "OPENING");

  const filtered = rows.filter((row) => {
    const term = search.trim().toLowerCase();

    return (
      (!term || row.material.name.toLowerCase().includes(term)) &&
      (category === "ALL" || row.material.category === category) &&
      (!lowOnly || row.shortBy > 0)
    );
  });

  const shortages = rows.filter((row) => row.shortBy > 0).length;

  function openMovement(kind: MovementKind, materialId = "") {
    setDialog({ kind, materialId, taskName: "", quantity: "", note: "" });
    setDialogErrors({});
  }

  function submitMovement() {
    if (!dialog) return;

    const row = rows.find((candidate) => candidate.material.id === dialog.materialId);
    const quantity = Number(dialog.quantity);
    const errors: Record<string, string> = {};

    if (!row) {
      errors.materialId = "Select a material.";
    }

    Object.assign(
      errors,
      validateMovement({
        type: dialog.kind,
        quantity,
        available: row?.available ?? 0,
        hasOpening: true,
        note: dialog.note,
        taskId: dialog.taskName,
      })
    );

    setDialogErrors(errors);

    if (Object.keys(errors).length > 0 || !row) {
      return;
    }

    update((current) =>
      addMovement(current, {
        materialId: row.material.id,
        type: dialog.kind,
        quantity,
        date: new Date().toISOString().slice(0, 10),
        taskName: dialog.taskName || null,
        reference: null,
        note: dialog.note.trim() || null,
        byName: recorderName,
      })
    );

    const remaining =
      dialog.kind === "RETURNED" ? row.available + quantity : row.available - quantity;

    setResult(
      `${kindLabels[dialog.kind]} of ${formatNumber(quantity)} ${row.material.unit} ${row.material.name} is shown in the ledger. Available now: ${formatNumber(remaining)} ${row.material.unit}.`
    );
    setDialog(null);
  }

  function submitOpening() {
    const entries = Object.entries(openingValues).filter(([, value]) => value.trim() !== "");

    if (entries.length === 0) {
      setOpeningError("Enter an opening quantity for at least one material.");
      return;
    }

    for (const [materialId, value] of entries) {
      const errors = validateMovement({
        type: "OPENING",
        quantity: Number(value),
        available: 0,
        hasOpening: hasOpening(materialId),
        note: "",
        taskId: "",
      });
      const message = errors.quantity ?? errors.type;

      if (message) {
        const material = demoMaterials.find((candidate) => candidate.id === materialId);
        setOpeningError(`${material?.name}: ${message}`);
        return;
      }
    }

    update((current) =>
      entries.reduce(
        (next, [materialId, value]) =>
          addMovement(next, {
            materialId,
            type: "OPENING",
            quantity: Number(value),
            date: new Date().toISOString().slice(0, 10),
            taskName: null,
            reference: null,
            note: "Opening stock",
            byName: recorderName,
          }),
        current
      )
    );

    setOpeningOpen(false);
    setOpeningValues({});
    setResult(`Opening stock is shown for ${entries.length} material${entries.length === 1 ? "" : "s"}.`);
  }

  const dialogRow = rows.find((row) => row.material.id === dialog?.materialId);

  /* ---------- Movement dialog (shared by both views) ---------- */

  function renderMovementDialog() {
    return (
      <FormDialog
        open={dialog !== null}
        title="Record Stock Movement"
        description={
          dialogRow
            ? `${dialogRow.material.name} · available ${formatNumber(dialogRow.available)} ${dialogRow.material.unit}`
            : "Choose the movement type and material."
        }
        submitLabel={dialog ? (dialog.kind === "ISSUED" ? "Issue Material" : dialog.kind === "RETURNED" ? "Record Return" : "Record Wastage") : "Save"}
        onCancel={() => setDialog(null)}
        onSubmit={submitMovement}
      >
        {dialog && (
          <>
            <div role="radiogroup" aria-label="Movement type" className="flex flex-wrap gap-2">
              {(Object.keys(kindLabels) as MovementKind[]).map((kind) => (
                <Button
                  key={kind}
                  type="button"
                  size="small"
                  variant={dialog.kind === kind ? "primary" : "secondary"}
                  role="radio"
                  aria-checked={dialog.kind === kind}
                  onClick={() => {
                    setDialog({ ...dialog, kind });
                    setDialogErrors({});
                  }}
                >
                  {kindLabels[kind]}
                </Button>
              ))}
            </div>

            <FormField name="movement-material" label="Material" required errors={dialogErrors.materialId ? [dialogErrors.materialId] : undefined}>
              <select
                id="movement-material"
                value={dialog.materialId}
                onChange={(event) => setDialog({ ...dialog, materialId: event.target.value })}
                aria-invalid={Boolean(dialogErrors.materialId)}
                className="app-input"
              >
                <option value="" disabled>
                  Select material
                </option>
                {rows.map((row) => (
                  <option key={row.material.id} value={row.material.id}>
                    {row.material.name} ({row.material.unit})
                  </option>
                ))}
              </select>
            </FormField>

            {dialog.kind !== "WASTED" && (
              <FormField
                name="movement-task"
                label="Task"
                required={dialog.kind === "ISSUED"}
                errors={dialogErrors.taskId ? [dialogErrors.taskId] : undefined}
              >
                <select
                  id="movement-task"
                  value={dialog.taskName}
                  onChange={(event) => setDialog({ ...dialog, taskName: event.target.value })}
                  aria-invalid={Boolean(dialogErrors.taskId)}
                  className="app-input"
                >
                  <option value="">{dialog.kind === "ISSUED" ? "Select task" : "No task"}</option>
                  {demoStockTasks.map((task) => (
                    <option key={task} value={task}>
                      {task}
                    </option>
                  ))}
                </select>
              </FormField>
            )}

            <FormField
              name="movement-quantity"
              label={`Quantity${dialogRow ? ` (${dialogRow.material.unit})` : ""}`}
              required
              errors={dialogErrors.quantity ? [dialogErrors.quantity] : undefined}
            >
              <input
                id="movement-quantity"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={dialog.quantity}
                onChange={(event) => setDialog({ ...dialog, quantity: event.target.value })}
                aria-invalid={Boolean(dialogErrors.quantity)}
                className="app-input"
              />
            </FormField>

            <FormField
              name="movement-note"
              label={dialog.kind === "WASTED" ? "Reason" : "Note"}
              required={dialog.kind === "WASTED"}
              errors={dialogErrors.note ? [dialogErrors.note] : undefined}
            >
              <textarea
                id="movement-note"
                rows={2}
                value={dialog.note}
                onChange={(event) => setDialog({ ...dialog, note: event.target.value })}
                aria-invalid={Boolean(dialogErrors.note)}
                className="app-input"
              />
            </FormField>
          </>
        )}
      </FormDialog>
    );
  }

  /* ---------- Ledger view ---------- */

  if (ledgerId) {
    const row = rows.find((candidate) => candidate.material.id === ledgerId)!;
    const ledger = state.movements
      .filter((movement) => movement.materialId === ledgerId)
      .slice()
      .sort((a, b) => (a.date === b.date ? b.id.localeCompare(a.id) : b.date.localeCompare(a.date)));

    return (
      <div className="min-w-0 space-y-6 desktop:space-y-8">
        <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
          <div className="space-y-1">
            <h2 className="app-section-title">{row.material.name} ledger</h2>
            <p className="app-description">Every stock movement for this material, newest first.</p>
          </div>
          <div className="flex flex-col gap-3 tablet:flex-row">
            <Button type="button" variant="secondary" onClick={() => setLedgerId(null)}>
              Back to Stock
            </Button>
            {canRecord && (
              <Button type="button" onClick={() => openMovement("ISSUED", row.material.id)}>
                Record Movement
              </Button>
            )}
          </div>
        </div>

        <DemoResultMessage message={result} />

        <StatGrid
          label={`${row.material.name} stock summary`}
          statistics={[
            {
              label: "Available",
              value: `${formatNumber(row.available)} ${row.material.unit}`,
              description: row.shortBy > 0 ? `Short by ${formatNumber(row.shortBy)} for the next 7 days` : "Covers the next 7 days",
              tone: row.shortBy > 0 ? "danger" : "success",
            },
            { label: "Received", value: `${formatNumber(row.received)} ${row.material.unit}`, description: "From goods receipts" },
            { label: "Issued", value: `${formatNumber(row.issued)} ${row.material.unit}`, description: "To tasks" },
            { label: "Wasted", value: `${formatNumber(row.wasted)} ${row.material.unit}`, description: "Recorded with a reason" },
          ]}
        />

        <Card className="space-y-5">
          <CardHeader title="Ledger" description="Ledger entries are never edited; a correction is a new movement." />

          {ledger.length === 0 ? (
            <p className="app-description">No movements recorded yet.</p>
          ) : (
            <>
              <ul className="divide-y divide-border desktop:hidden">
                {ledger.map((movement) => (
                  <li key={movement.id} className="space-y-1 py-3 first:pt-0">
                    <div className="flex items-start justify-between gap-3">
                      <StatusText label={stockMovementLabels[movement.type]} colorClass={stockMovementColors[movement.type]} />
                      <span className="text-sm font-semibold tabular-nums">
                        {movement.type === "ISSUED" || movement.type === "WASTED" ? "−" : "+"}
                        {formatNumber(movement.quantity)} {row.material.unit}
                      </span>
                    </div>
                    <p className="text-sm text-muted">
                      {formatDate(movement.date)} · {movement.taskName ?? movement.reference ?? movement.note ?? "—"}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="hidden overflow-x-auto desktop:block">
                <table className="app-table w-full text-left text-sm">
                  <thead>
                    <tr className="border-b border-border">
                      <th scope="col" className="p-3">Date</th>
                      <th scope="col" className="p-3">Type</th>
                      <th scope="col" className="p-3 text-right">Quantity ({row.material.unit})</th>
                      <th scope="col" className="p-3">Task or reference</th>
                      <th scope="col" className="p-3">Note</th>
                      <th scope="col" className="p-3">Recorded by</th>
                    </tr>
                  </thead>
                  <tbody>
                    {ledger.map((movement) => (
                      <tr key={movement.id} className="border-b border-border last:border-b-0">
                        <td className="whitespace-nowrap p-3">{formatDate(movement.date)}</td>
                        <td className="p-3">
                          <StatusText label={stockMovementLabels[movement.type]} colorClass={stockMovementColors[movement.type]} />
                        </td>
                        <td className="p-3 text-right tabular-nums">
                          {movement.type === "ISSUED" || movement.type === "WASTED" ? "−" : "+"}
                          {formatNumber(movement.quantity)}
                        </td>
                        <td className="p-3">{movement.taskName ?? movement.reference ?? "—"}</td>
                        <td className="p-3">{movement.note ?? "—"}</td>
                        <td className="p-3">{movement.byName}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          )}
        </Card>

        {renderMovementDialog()}
      </div>
    );
  }

  /* ---------- Stock list ---------- */

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      {canRecord && (
        <div className="flex flex-col gap-3 tablet:flex-row tablet:justify-end">
          <Button
            type="button"
            variant="secondary"
            onClick={() => {
              setOpeningOpen(true);
              setOpeningError(null);
            }}
          >
            Opening Stock
          </Button>
          <Button type="button" onClick={() => openMovement("ISSUED")}>
            Record Movement
          </Button>
        </div>
      )}

      <DemoResultMessage message={result} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${rows.length} materials · ${shortages} below the 7-day need`}
        canReset={search !== "" || category !== "ALL" || lowOnly}
        onReset={() => {
          setSearch("");
          setCategory("ALL");
          setLowOnly(false);
        }}
      >
        <div className="min-w-0 space-y-2">
          <label htmlFor="stock-search" className="app-label">
            Search material
          </label>
          <input
            id="stock-search"
            type="search"
            placeholder="Material name"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            className="app-input"
          />
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="stock-category" className="app-label">
            Category
          </label>
          <select id="stock-category" value={category} onChange={(event) => setCategory(event.target.value)} className="app-input">
            <option value="ALL">All categories</option>
            {categories.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="stock-show" className="app-label">
            Show
          </label>
          <select
            id="stock-show"
            value={lowOnly ? "LOW" : "ALL"}
            onChange={(event) => setLowOnly(event.target.value === "LOW")}
            className="app-input"
          >
            <option value="ALL">All materials</option>
            <option value="LOW">Below 7-day need</option>
          </select>
        </div>
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState title="No matching materials" description="Try another search, category or filter." />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filtered.map((row) => (
              <Card key={row.material.id} className="space-y-2">
                <div className="flex items-start justify-between gap-3">
                  <h3 className="font-semibold">{row.material.name}</h3>
                  <span className="text-sm text-muted">{row.material.unit}</span>
                </div>
                <p className={`text-2xl font-bold tabular-nums ${row.shortBy > 0 ? "text-danger" : ""}`}>
                  {formatNumber(row.available)}
                </p>
                <p className="text-sm text-muted">
                  Received {formatNumber(row.received)} · Issued {formatNumber(row.issued)} · Wasted {formatNumber(row.wasted)}
                </p>
                {row.shortBy > 0 && (
                  <p className="text-sm font-semibold text-danger">
                    Below 7-day need ({formatNumber(row.need)})
                  </p>
                )}
                <div className="flex gap-2 pt-2">
                  {canRecord && (
                    <Button type="button" size="small" onClick={() => openMovement("ISSUED", row.material.id)}>
                      Issue
                    </Button>
                  )}
                  <Button type="button" size="small" variant="secondary" onClick={() => setLedgerId(row.material.id)}>
                    Ledger
                  </Button>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Material</th>
                    <th scope="col" className="p-3">Unit</th>
                    <th scope="col" className="p-3 text-right">Opening</th>
                    <th scope="col" className="p-3 text-right">Received</th>
                    <th scope="col" className="p-3 text-right">Issued</th>
                    <th scope="col" className="p-3 text-right">Returned</th>
                    <th scope="col" className="p-3 text-right">Wasted</th>
                    <th scope="col" className="p-3 text-right">Available</th>
                    <th scope="col" className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filtered.map((row) => (
                    <tr key={row.material.id} className="border-b border-border last:border-b-0">
                      <td className="p-3">
                        <span className="font-semibold">{row.material.name}</span>
                        {row.shortBy > 0 && (
                          <span className="block text-xs font-semibold text-danger">Below 7-day need</span>
                        )}
                      </td>
                      <td className="p-3">{row.material.unit}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(row.opening)}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(row.received)}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(row.issued)}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(row.returned)}</td>
                      <td className="p-3 text-right tabular-nums">{formatNumber(row.wasted)}</td>
                      <td className={`p-3 text-right font-bold tabular-nums ${row.shortBy > 0 ? "text-danger" : ""}`}>
                        {formatNumber(row.available)}
                      </td>
                      <td className="p-3">
                        <div className="flex gap-2">
                          {canRecord && (
                            <Button type="button" size="small" variant="secondary" onClick={() => openMovement("ISSUED", row.material.id)}>
                              Issue
                            </Button>
                          )}
                          <Button type="button" size="small" variant="ghost" onClick={() => setLedgerId(row.material.id)}>
                            Ledger
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}

      {renderMovementDialog()}

      <FormDialog
        open={openingOpen}
        title="Opening Stock"
        description="Stock already on site before the system was used. Each material can have opening stock recorded only once."
        submitLabel="Save Opening Stock"
        onCancel={() => setOpeningOpen(false)}
        onSubmit={submitOpening}
      >
        {openingError && (
          <p role="alert" className="text-sm text-danger">
            {openingError}
          </p>
        )}
        <ul className="divide-y divide-border">
          {demoMaterials.map((material) => {
            const recorded = state.movements.find(
              (movement) => movement.materialId === material.id && movement.type === "OPENING"
            );

            return (
              <li key={material.id} className="flex items-center justify-between gap-3 py-3">
                <label htmlFor={`opening-${material.id}`} className="text-sm">
                  {material.name} ({material.unit})
                </label>
                {recorded ? (
                  <span className="text-right text-xs text-muted">
                    Recorded: {formatNumber(recorded.quantity)} on {formatDate(recorded.date)}
                  </span>
                ) : (
                  <input
                    id={`opening-${material.id}`}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={openingValues[material.id] ?? ""}
                    onChange={(event) =>
                      setOpeningValues((current) => ({ ...current, [material.id]: event.target.value }))
                    }
                    className="app-input w-32"
                  />
                )}
              </li>
            );
          })}
        </ul>
      </FormDialog>
    </div>
  );
}
