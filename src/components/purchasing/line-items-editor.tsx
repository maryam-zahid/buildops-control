"use client";

import Button from "@/components/ui/button";

import { formatPKR } from "@/constants/format";
import { lineAmount, linesTotal } from "@/lib/purchasing";
import { demoMaterials, getDemoMaterial } from "@/demo/materials";

/* Rows of material, quantity and rate with amounts and a total
   (LineItemsEditor in the plan). Values are kept as text while typing. */

export type EditableLine = { key: string; materialId: string; quantity: string; rate: string };

export default function LineItemsEditor({
  lines,
  onChange,
  errors,
  suggestedRate,
  materialIds,
  fixedMaterials = false,
  hint,
}: {
  lines: EditableLine[];
  onChange: (lines: EditableLine[]) => void;
  errors: Record<string, string>;
  suggestedRate: (materialId: string) => number;
  materialIds?: readonly string[];
  fixedMaterials?: boolean;
  hint?: (materialId: string) => string | null;
}) {
  const choices = demoMaterials.filter((material) => !materialIds || materialIds.includes(material.id));
  const parsed = lines.map((line) => ({ quantity: Number(line.quantity) || 0, rate: Number(line.rate) || 0 }));

  const update = (key: string, change: Partial<EditableLine>) =>
    onChange(lines.map((line) => (line.key === key ? { ...line, ...change } : line)));

  return (
    <fieldset className="min-w-0 space-y-4">
      <legend className="app-label mb-2">
        Materials <span className="text-danger" aria-hidden="true">*</span>
      </legend>

      {lines.map((line, index) => {
        const material = getDemoMaterial(line.materialId);
        const error = errors[`line-${index}`];
        const extra = line.materialId && hint ? hint(line.materialId) : null;

        return (
          <div key={line.key} className="grid grid-cols-2 gap-3 rounded-lg border border-border p-3 tablet:grid-cols-[2fr_1fr_1fr_1fr_auto] tablet:items-end">
            <div className="col-span-2 min-w-0 space-y-1 tablet:col-span-1">
              <label htmlFor={`${line.key}-material`} className="text-sm text-muted">
                Material
              </label>
              <select
                id={`${line.key}-material`}
                value={line.materialId}
                disabled={fixedMaterials}
                onChange={(event) =>
                  update(line.key, { materialId: event.target.value, rate: String(suggestedRate(event.target.value) || "") })
                }
                className="app-input"
              >
                <option value="">Select material</option>
                {choices.map((choice) => (
                  <option key={choice.id} value={choice.id}>
                    {choice.name} ({choice.unit})
                  </option>
                ))}
              </select>
            </div>
            <div className="min-w-0 space-y-1">
              <label htmlFor={`${line.key}-quantity`} className="text-sm text-muted">
                Quantity{material ? ` (${material.unit})` : ""}
              </label>
              <input
                id={`${line.key}-quantity`}
                type="number"
                min="0"
                inputMode="decimal"
                value={line.quantity}
                onChange={(event) => update(line.key, { quantity: event.target.value })}
                className="app-input"
              />
            </div>
            <div className="min-w-0 space-y-1">
              <label htmlFor={`${line.key}-rate`} className="text-sm text-muted">
                Rate (PKR)
              </label>
              <input
                id={`${line.key}-rate`}
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={line.rate}
                onChange={(event) => update(line.key, { rate: event.target.value })}
                className="app-input"
              />
            </div>
            <p className="min-w-0 space-y-1 text-sm">
              <span className="block text-muted">Amount</span>
              <span className="block font-semibold tabular-nums">{formatPKR(lineAmount(parsed[index]))}</span>
            </p>
            {!fixedMaterials && (
              <Button
                type="button"
                variant="ghost"
                size="small"
                disabled={lines.length === 1}
                onClick={() => onChange(lines.filter((item) => item.key !== line.key))}
              >
                Remove
              </Button>
            )}
            {(error || extra) && (
              <p role={error ? "alert" : undefined} className={`col-span-2 text-sm tablet:col-span-5 ${error ? "text-danger" : "text-muted"}`}>
                {error ?? extra}
              </p>
            )}
          </div>
        );
      })}

      {errors.lines && (
        <p role="alert" className="text-sm text-danger">
          {errors.lines}
        </p>
      )}

      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        {!fixedMaterials ? (
          <Button
            type="button"
            variant="secondary"
            size="small"
            onClick={() => onChange([...lines, { key: `line-${Date.now()}`, materialId: "", quantity: "", rate: "" }])}
          >
            Add Material
          </Button>
        ) : (
          <span />
        )}
        <p className="text-base font-semibold tabular-nums">Total {formatPKR(linesTotal(parsed))}</p>
      </div>
    </fieldset>
  );
}
