"use client";

import { useActionState, useState } from "react";
import { useRouter } from "next/navigation";

import { saveBoqItemAction } from "@/actions/boq.actions";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";

import { calculateItemCost } from "@/lib/boq";
import { formatPKR, formatPKRRate } from "@/constants/format";
import { boqPhases, boqUnits } from "@/types/boq.types";

import type { ActionState } from "@/types/action.types";
import type { LiveBoqItem } from "@/types/boq-live.types";
import type { MaterialLatestRate } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

type Line = { key: number; materialId: string; consumptionPerUnit: string; wastagePercent: string; rate: string };

/* ========================================
   BOQ ITEM FORM (LIVE)
   Rate analysis: material consumption per unit × (1 + wastage) × rate,
   plus labour and other rates per unit; or a lump sum. The preview uses
   the same formula as the saved BOQ (lib/boq.ts).
======================================== */

export default function BoqItemForm({
  projectId,
  item,
  materials,
  tasks,
  onDone,
}: {
  projectId: string;
  item: LiveBoqItem | null;
  materials: MaterialLatestRate[];
  tasks: { id: string; name: string }[];
  onDone: () => void;
}) {
  const router = useRouter();
  const [isLumpSum, setIsLumpSum] = useState(item?.isLumpSum ?? false);
  const [quantity, setQuantity] = useState(String(item?.quantity ?? ""));
  const [labourRate, setLabourRate] = useState(String(item?.labourRate ?? ""));
  const [otherRate, setOtherRate] = useState(String(item?.otherRate ?? ""));
  const [lump, setLump] = useState({
    material: String(item?.lumpSumMaterial ?? ""),
    labour: String(item?.lumpSumLabour ?? ""),
    other: String(item?.lumpSumOther ?? ""),
  });
  const [lines, setLines] = useState<Line[]>(
    item?.rateLines.map((line, index) => ({
      key: index,
      materialId: line.materialId,
      consumptionPerUnit: String(line.consumptionPerUnit),
      wastagePercent: String(line.wastagePercent),
      rate: String(line.rate),
    })) ?? []
  );
  const [nextKey, setNextKey] = useState(1000);

  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await saveBoqItemAction(projectId, item?.id ?? null, previous, formData);
    if (result.success) {
      router.refresh();
      onDone();
    }
    return result;
  }, initialState);

  // Materials already on the item stay selectable even without a current rate.
  const choices = [
    ...materials,
    ...(item?.rateLines
      .filter((line) => !materials.some((material) => material.id === line.materialId))
      .map((line) => ({ id: line.materialId, code: "", name: line.materialName, unit: line.materialUnit, latestRate: null, rateDate: null })) ?? []),
  ];

  const num = (value: string) => (value.trim() === "" ? 0 : Number(value) || 0);
  const parsedLines = lines
    .filter((line) => line.materialId)
    .map((line) => ({
      materialId: line.materialId,
      consumptionPerUnit: num(line.consumptionPerUnit),
      wastagePercent: num(line.wastagePercent),
      rate: num(line.rate),
    }));
  const preview = calculateItemCost({
    quantity: isLumpSum ? 1 : num(quantity),
    isLumpSum,
    rateLines: isLumpSum ? [] : parsedLines,
    labourRate: num(labourRate),
    otherRate: num(otherRate),
    lumpSumMaterial: num(lump.material),
    lumpSumLabour: num(lump.labour),
    lumpSumOther: num(lump.other),
  });

  function updateLine(key: number, patch: Partial<Line>) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, ...patch } : line)));
  }

  function chooseMaterial(key: number, materialId: string) {
    const material = materials.find((candidate) => candidate.id === materialId);
    updateLine(key, { materialId, ...(material?.latestRate ? { rate: String(material.latestRate) } : {}) });
  }

  const errors = state.errors ?? {};

  return (
    <Card>
      <CardHeader
        title={item ? `Edit ${item.code}` : "Add BOQ Item"}
        description="Rates default to the latest Rate Log rate; you can change them for this BOQ."
        actions={
          <Button type="button" variant="ghost" size="small" onClick={onDone}>
            Cancel
          </Button>
        }
      />
      <form action={action} className="space-y-5">
        <FormMessage state={state} />
        <input type="hidden" name="rateLines" value={JSON.stringify(isLumpSum ? [] : parsedLines)} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
          <FormField name="code" label="Item Code" required errors={errors.code}>
            <input id="code" name="code" className="app-input" defaultValue={item?.code} placeholder="FD-01" />
          </FormField>
          <FormField name="phase" label="Phase" required errors={errors.phase}>
            <select id="phase" name="phase" className="app-input" defaultValue={item?.phase ?? ""}>
              <option value="">Select phase</option>
              {boqPhases.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </FormField>
          <div className="tablet:col-span-2">
            <FormField name="description" label="Description" required errors={errors.description}>
              <input id="description" name="description" className="app-input" defaultValue={item?.description} placeholder="RCC raft foundation 1:1.5:3" />
            </FormField>
          </div>
          <FormField name="taskId" label="Task" description="Optional: the task this work belongs to." errors={errors.taskId}>
            <select id="taskId" name="taskId" className="app-input" defaultValue={item?.taskId ?? ""}>
              <option value="">No task</option>
              {tasks.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.name}
                </option>
              ))}
            </select>
          </FormField>
          <label className="flex min-h-11 items-center gap-3 self-end text-sm font-medium">
            <input type="checkbox" name="isLumpSum" className="size-4" checked={isLumpSum} onChange={(event) => setIsLumpSum(event.target.checked)} />
            Lump-sum item (fixed amounts)
          </label>
        </div>

        {isLumpSum ? (
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
            <input type="hidden" name="unit" value="LS" />
            <FormField name="lumpSumMaterial" label="Material (PKR)" errors={errors.lumpSumMaterial}>
              <input id="lumpSumMaterial" name="lumpSumMaterial" type="number" min="0" className="app-input" value={lump.material} onChange={(event) => setLump({ ...lump, material: event.target.value })} />
            </FormField>
            <FormField name="lumpSumLabour" label="Labour (PKR)" errors={errors.lumpSumLabour}>
              <input id="lumpSumLabour" name="lumpSumLabour" type="number" min="0" className="app-input" value={lump.labour} onChange={(event) => setLump({ ...lump, labour: event.target.value })} />
            </FormField>
            <FormField name="lumpSumOther" label="Other (PKR)" errors={errors.lumpSumOther}>
              <input id="lumpSumOther" name="lumpSumOther" type="number" min="0" className="app-input" value={lump.other} onChange={(event) => setLump({ ...lump, other: event.target.value })} />
            </FormField>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-4">
              <FormField name="unit" label="Unit" required errors={errors.unit}>
                <select id="unit" name="unit" className="app-input" defaultValue={item?.unit && item.unit !== "LS" ? item.unit : ""}>
                  <option value="">Select unit</option>
                  {boqUnits
                    .filter((unit) => unit !== "LS")
                    .map((unit) => (
                      <option key={unit} value={unit}>
                        {unit}
                      </option>
                    ))}
                </select>
              </FormField>
              <FormField name="quantity" label="Quantity" required errors={errors.quantity}>
                <input id="quantity" name="quantity" type="number" min="0" step="0.01" className="app-input" value={quantity} onChange={(event) => setQuantity(event.target.value)} />
              </FormField>
              <FormField name="labourRate" label="Labour rate / unit" errors={errors.labourRate}>
                <input id="labourRate" name="labourRate" type="number" min="0" step="0.01" className="app-input" value={labourRate} onChange={(event) => setLabourRate(event.target.value)} />
              </FormField>
              <FormField name="otherRate" label="Other rate / unit" description="Equipment, transport, overheads" errors={errors.otherRate}>
                <input id="otherRate" name="otherRate" type="number" min="0" step="0.01" className="app-input" value={otherRate} onChange={(event) => setOtherRate(event.target.value)} />
              </FormField>
            </div>

            <fieldset className="space-y-3">
              <legend className="app-label">Rate Analysis (materials per unit)</legend>
              {lines.length === 0 && <p className="text-sm text-muted">No material lines. Labour-only items (e.g. excavation) need only a labour or other rate.</p>}
              {lines.map((line) => {
                const material = choices.find((candidate) => candidate.id === line.materialId);

                return (
                  <div key={line.key} className="grid grid-cols-1 gap-3 rounded-lg border border-border p-3 tablet:grid-cols-[2fr_1fr_1fr_1fr_auto] tablet:items-end">
                    <label className="space-y-1 text-sm">
                      <span className="app-label">Material</span>
                      <select className="app-input" value={line.materialId} onChange={(event) => chooseMaterial(line.key, event.target.value)}>
                        <option value="">Select material</option>
                        {choices.map((candidate) => (
                          <option key={candidate.id} value={candidate.id}>
                            {candidate.name} ({candidate.unit})
                          </option>
                        ))}
                      </select>
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="app-label">Per unit{material ? ` (${material.unit})` : ""}</span>
                      <input className="app-input" type="number" min="0" step="0.0001" value={line.consumptionPerUnit} onChange={(event) => updateLine(line.key, { consumptionPerUnit: event.target.value })} />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="app-label">Wastage %</span>
                      <input className="app-input" type="number" min="0" max="50" step="0.5" value={line.wastagePercent} onChange={(event) => updateLine(line.key, { wastagePercent: event.target.value })} />
                    </label>
                    <label className="space-y-1 text-sm">
                      <span className="app-label">Rate (PKR)</span>
                      <input className="app-input" type="number" min="0" step="0.01" value={line.rate} onChange={(event) => updateLine(line.key, { rate: event.target.value })} />
                    </label>
                    <Button type="button" variant="ghost" size="small" onClick={() => setLines((current) => current.filter((candidate) => candidate.key !== line.key))}>
                      Remove
                    </Button>
                  </div>
                );
              })}
              <Button
                type="button"
                variant="secondary"
                size="small"
                onClick={() => {
                  setLines((current) => [...current, { key: nextKey, materialId: "", consumptionPerUnit: "", wastagePercent: "0", rate: "" }]);
                  setNextKey(nextKey + 1);
                }}
              >
                Add Material Line
              </Button>
              {errors.rateLines && (
                <p role="alert" className="text-sm text-danger">
                  {errors.rateLines.join(" ")}
                </p>
              )}
            </fieldset>
          </>
        )}

        <div className="rounded-lg bg-surface-hover p-4 text-sm">
          <p className="font-semibold">Cost preview: {formatPKR(preview.total)}</p>
          <p className="text-muted">
            {isLumpSum
              ? `Material ${formatPKR(preview.materialCost)} · Labour ${formatPKR(preview.labourCost)} · Other ${formatPKR(preview.otherCost)}`
              : `Material ${formatPKRRate(preview.materialPerUnit)} per unit → ${formatPKR(preview.materialCost)} · Labour ${formatPKR(preview.labourCost)} · Other ${formatPKR(preview.otherCost)}`}
          </p>
        </div>

        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : item ? "Save Changes" : "Add Item"}
          </Button>
        </div>
      </form>
    </Card>
  );
}
