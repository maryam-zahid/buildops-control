"use client";

import { useState, type FormEvent } from "react";

import Button from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";

import {
  calculateItemCost,
  calculateLineCost,
  lumpSumDifference,
  sharePercent,
} from "@/lib/boq";
import { formatNumber, formatPKR, formatPKRRate } from "@/constants/format";
import { demoMaterialRates } from "@/demo/boq";

import {
  boqPhases,
  boqUnits,
  type BoqItem,
  type BoqPhase,
  type BoqUnit,
} from "@/types/boq.types";

/* ========================================
   BOQ ITEM EDITOR (K1 / B3 / B4)
   Rate analysis or lump sum, with costs calculated live by
   lib/boq.ts. Saving returns the item to the BOQ list on screen.
======================================== */

type LineValues = {
  id: string;
  materialName: string;
  consumptionPerUnit: string;
  wastagePercent: string;
  rate: string;
};

type EditorValues = {
  phase: BoqPhase;
  code: string;
  description: string;
  unit: BoqUnit;
  quantity: string;
  isLumpSum: boolean;
  labourRate: string;
  otherRate: string;
  lumpSumAmount: string;
  lumpSumMaterial: string;
  lumpSumLabour: string;
  lumpSumOther: string;
  lines: LineValues[];
};

type Errors = Record<string, string[] | undefined>;

const toNumber = (value: string) => {
  const parsed = Number(value.replaceAll(",", ""));
  return Number.isFinite(parsed) ? parsed : 0;
};

function toValues(item: BoqItem | null): EditorValues {
  if (!item) {
    return {
      phase: "Grey Structure",
      code: "",
      description: "",
      unit: "cft",
      quantity: "",
      isLumpSum: false,
      labourRate: "",
      otherRate: "",
      lumpSumAmount: "",
      lumpSumMaterial: "",
      lumpSumLabour: "",
      lumpSumOther: "",
      lines: [],
    };
  }

  const lumpSum = item.lumpSumMaterial + item.lumpSumLabour + item.lumpSumOther;

  return {
    phase: item.phase,
    code: item.code,
    description: item.description,
    unit: item.unit,
    quantity: String(item.quantity),
    isLumpSum: item.isLumpSum,
    labourRate: String(item.labourRate),
    otherRate: String(item.otherRate),
    lumpSumAmount: item.isLumpSum ? String(lumpSum) : "",
    lumpSumMaterial: item.isLumpSum ? String(item.lumpSumMaterial) : "",
    lumpSumLabour: item.isLumpSum ? String(item.lumpSumLabour) : "",
    lumpSumOther: item.isLumpSum ? String(item.lumpSumOther) : "",
    lines: item.rateLines.map((rateLine) => ({
      id: rateLine.id,
      materialName: rateLine.materialName,
      consumptionPerUnit: String(rateLine.consumptionPerUnit),
      wastagePercent: String(rateLine.wastagePercent),
      rate: String(rateLine.rate),
    })),
  };
}

function toItem(values: EditorValues, id: string): BoqItem {
  return {
    id,
    code: values.code.trim().toUpperCase(),
    phase: values.phase,
    description: values.description.trim(),
    unit: values.isLumpSum ? "LS" : values.unit,
    quantity: values.isLumpSum ? 1 : toNumber(values.quantity),
    isLumpSum: values.isLumpSum,
    labourRate: values.isLumpSum ? 0 : toNumber(values.labourRate),
    otherRate: values.isLumpSum ? 0 : toNumber(values.otherRate),
    lumpSumMaterial: values.isLumpSum ? toNumber(values.lumpSumMaterial) : 0,
    lumpSumLabour: values.isLumpSum ? toNumber(values.lumpSumLabour) : 0,
    lumpSumOther: values.isLumpSum ? toNumber(values.lumpSumOther) : 0,
    rateLines: values.isLumpSum
      ? []
      : values.lines.map((lineValues) => {
          const material = demoMaterialRates.find((option) => option.name === lineValues.materialName);

          return {
            id: lineValues.id,
            materialName: lineValues.materialName,
            materialUnit: material?.unit ?? "",
            consumptionPerUnit: toNumber(lineValues.consumptionPerUnit),
            wastagePercent: toNumber(lineValues.wastagePercent),
            rate: toNumber(lineValues.rate),
          };
        }),
  };
}

function validate(values: EditorValues, takenCodes: readonly string[]): Errors {
  const errors: Errors = {};
  const code = values.code.trim().toUpperCase();

  if (!/^[A-Z]{1,4}-\d{2,3}$/.test(code)) {
    errors.code = ["Use a code like RCC-02."];
  } else if (takenCodes.includes(code)) {
    errors.code = ["This code is already used in this BOQ."];
  }

  if (values.description.trim().length < 5) {
    errors.description = ["Enter a description of at least 5 characters."];
  }

  if (values.isLumpSum) {
    const amount = toNumber(values.lumpSumAmount);

    if (amount <= 0) {
      errors.lumpSumAmount = ["Enter the lump-sum amount."];
    } else {
      const difference = lumpSumDifference(
        amount,
        toNumber(values.lumpSumMaterial),
        toNumber(values.lumpSumLabour),
        toNumber(values.lumpSumOther)
      );

      if (difference !== 0) {
        errors.lumpSumOther = [
          `Shares must add up to the lump-sum amount (difference ${formatPKR(Math.abs(difference))}).`,
        ];
      }
    }

    return errors;
  }

  if (toNumber(values.quantity) <= 0) {
    errors.quantity = ["Quantity must be greater than 0."];
  }

  if (toNumber(values.labourRate) < 0) {
    errors.labourRate = ["Labour rate cannot be negative."];
  }

  if (toNumber(values.otherRate) < 0) {
    errors.otherRate = ["Other rate cannot be negative."];
  }

  values.lines.forEach((lineValues, index) => {
    if (!lineValues.materialName) {
      errors[`line-${index}`] = ["Select a material."];
    } else if (toNumber(lineValues.consumptionPerUnit) <= 0 || toNumber(lineValues.rate) <= 0) {
      errors[`line-${index}`] = ["Consumption and rate must be greater than 0."];
    } else if (toNumber(lineValues.wastagePercent) < 0 || toNumber(lineValues.wastagePercent) > 50) {
      errors[`line-${index}`] = ["Wastage must be between 0% and 50%."];
    }
  });

  if (
    values.lines.length === 0 &&
    toNumber(values.labourRate) <= 0 &&
    toNumber(values.otherRate) <= 0
  ) {
    errors.lines = ["Add at least one material line, or a labour or other rate."];
  }

  return errors;
}

type BoqItemEditorProps = {
  item: BoqItem | null;
  takenCodes: readonly string[];
  boqTotalWithoutItem: number;
  onSave: (item: BoqItem) => void;
  onCancel: () => void;
};

export default function BoqItemEditor({
  item,
  takenCodes,
  boqTotalWithoutItem,
  onSave,
  onCancel,
}: BoqItemEditorProps) {
  const [values, setValues] = useState<EditorValues>(() => toValues(item));
  const [errors, setErrors] = useState<Errors>({});
  const [lineCounter, setLineCounter] = useState(0);

  const draft = toItem(values, item?.id ?? "new");
  const cost = calculateItemCost(draft);
  const unitLabel = values.isLumpSum ? "LS" : values.unit;

  function set<K extends keyof EditorValues>(field: K, value: EditorValues[K]) {
    setValues((current) => ({ ...current, [field]: value }));
    setErrors((current) => ({ ...current, [field]: undefined }));
  }

  function setLine(index: number, field: keyof LineValues, value: string) {
    setValues((current) => ({
      ...current,
      lines: current.lines.map((lineValues, lineIndex) => {
        if (lineIndex !== index) {
          return lineValues;
        }

        // Choosing a material fills in its latest Rate Log entry.
        if (field === "materialName") {
          const material = demoMaterialRates.find((option) => option.name === value);

          return {
            ...lineValues,
            materialName: value,
            rate: material ? String(material.latestRate) : lineValues.rate,
          };
        }

        return { ...lineValues, [field]: value };
      }),
    }));
    setErrors((current) => ({ ...current, [`line-${index}`]: undefined, lines: undefined }));
  }

  function addLine() {
    setLineCounter((count) => count + 1);
    setValues((current) => ({
      ...current,
      lines: [
        ...current.lines,
        {
          id: `new-line-${lineCounter + 1}`,
          materialName: "",
          consumptionPerUnit: "",
          wastagePercent: "5",
          rate: "",
        },
      ],
    }));
    setErrors((current) => ({ ...current, lines: undefined }));
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const nextErrors = validate(values, takenCodes);
    setErrors(nextErrors);

    if (Object.values(nextErrors).some(Boolean)) {
      return;
    }

    onSave(toItem(values, item?.id ?? `new-${Date.now()}`));
  }

  const describedBy = (name: string) =>
    errors[name] ? `${name}-error` : undefined;

  return (
    <form noValidate onSubmit={handleSubmit} className="min-w-0 space-y-6">
      <Card className="space-y-5">
        <CardHeader title="Item Details" />

        <div className="app-form-grid">
          <FormField name="phase" label="Phase" required>
            <select
              id="phase"
              value={values.phase}
              onChange={(event) => set("phase", event.target.value as BoqPhase)}
              className="app-input"
            >
              {boqPhases.map((phase) => (
                <option key={phase} value={phase}>
                  {phase}
                </option>
              ))}
            </select>
          </FormField>

          <FormField name="code" label="Code" required description="For example RCC-02." errors={errors.code}>
            <input
              id="code"
              value={values.code}
              onChange={(event) => set("code", event.target.value)}
              aria-invalid={Boolean(errors.code)}
              aria-describedby={describedBy("code")}
              className="app-input uppercase"
            />
          </FormField>
        </div>

        <FormField name="description" label="Description" required errors={errors.description}>
          <input
            id="description"
            value={values.description}
            onChange={(event) => set("description", event.target.value)}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={describedBy("description")}
            className="app-input"
          />
        </FormField>

        <label className="flex min-h-11 items-center gap-3 text-sm">
          <input
            type="checkbox"
            checked={values.isLumpSum}
            onChange={(event) => set("isLumpSum", event.target.checked)}
            className="h-5 w-5 accent-primary"
          />
          Lump-sum item (finishing work without rate analysis)
        </label>

        {!values.isLumpSum && (
          <div className="app-form-grid">
            <FormField name="unit" label="Unit" required>
              <select
                id="unit"
                value={values.unit}
                onChange={(event) => set("unit", event.target.value as BoqUnit)}
                className="app-input"
              >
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
              <input
                id="quantity"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values.quantity}
                onChange={(event) => set("quantity", event.target.value)}
                aria-invalid={Boolean(errors.quantity)}
                aria-describedby={describedBy("quantity")}
                className="app-input"
              />
            </FormField>
          </div>
        )}
      </Card>

      {values.isLumpSum ? (
        <Card className="space-y-5">
          <CardHeader
            title="Lump-Sum Amount"
            description="Split the amount into material, labour and other so cost reports stay accurate."
          />

          <FormField name="lumpSumAmount" label="Lump-sum amount (PKR)" required errors={errors.lumpSumAmount}>
            <input
              id="lumpSumAmount"
              type="number"
              min={0}
              inputMode="numeric"
              value={values.lumpSumAmount}
              onChange={(event) => set("lumpSumAmount", event.target.value)}
              aria-invalid={Boolean(errors.lumpSumAmount)}
              aria-describedby={describedBy("lumpSumAmount")}
              className="app-input"
            />
          </FormField>

          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
            {(
              [
                ["lumpSumMaterial", "Material share (PKR)"],
                ["lumpSumLabour", "Labour share (PKR)"],
                ["lumpSumOther", "Other share (PKR)"],
              ] as const
            ).map(([field, label]) => (
              <FormField key={field} name={field} label={label} required errors={errors[field]}>
                <input
                  id={field}
                  type="number"
                  min={0}
                  inputMode="numeric"
                  value={values[field]}
                  onChange={(event) => {
                    set(field, event.target.value);
                    setErrors((current) => ({ ...current, lumpSumOther: undefined }));
                  }}
                  aria-invalid={Boolean(errors[field])}
                  aria-describedby={describedBy(field)}
                  className="app-input"
                />
              </FormField>
            ))}
          </div>
        </Card>
      ) : (
        <Card className="space-y-5">
          <CardHeader
            title="Rate Analysis"
            description={`Material cost per ${unitLabel} = consumption × (1 + wastage%) × rate.`}
          />

          {values.lines.length > 0 && (
            <div className="space-y-4">
              {values.lines.map((lineValues, index) => {
                const lineCost = calculateLineCost({
                  consumptionPerUnit: toNumber(lineValues.consumptionPerUnit),
                  wastagePercent: toNumber(lineValues.wastagePercent),
                  rate: toNumber(lineValues.rate),
                });
                const material = demoMaterialRates.find((option) => option.name === lineValues.materialName);
                const lineError = errors[`line-${index}`];

                return (
                  <fieldset
                    key={lineValues.id}
                    className="grid grid-cols-2 gap-3 rounded-lg border border-border p-4 desktop:grid-cols-[2fr_1fr_1fr_1fr_1fr_auto] desktop:items-end"
                  >
                    <legend className="sr-only">Material line {index + 1}</legend>

                    <div className="col-span-2 min-w-0 space-y-2 desktop:col-span-1">
                      <label htmlFor={`${lineValues.id}-material`} className="app-label">
                        Material
                      </label>
                      <select
                        id={`${lineValues.id}-material`}
                        value={lineValues.materialName}
                        onChange={(event) => setLine(index, "materialName", event.target.value)}
                        aria-invalid={Boolean(lineError)}
                        className="app-input"
                      >
                        <option value="" disabled>
                          Select material
                        </option>
                        {demoMaterialRates.map((option) => (
                          <option key={option.name} value={option.name}>
                            {option.name} ({option.unit})
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="min-w-0 space-y-2">
                      <label htmlFor={`${lineValues.id}-consumption`} className="app-label">
                        Per {unitLabel}
                      </label>
                      <input
                        id={`${lineValues.id}-consumption`}
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={lineValues.consumptionPerUnit}
                        onChange={(event) => setLine(index, "consumptionPerUnit", event.target.value)}
                        className="app-input"
                      />
                    </div>

                    <div className="min-w-0 space-y-2">
                      <label htmlFor={`${lineValues.id}-wastage`} className="app-label">
                        Wastage %
                      </label>
                      <input
                        id={`${lineValues.id}-wastage`}
                        type="number"
                        min={0}
                        max={50}
                        step="any"
                        inputMode="decimal"
                        value={lineValues.wastagePercent}
                        onChange={(event) => setLine(index, "wastagePercent", event.target.value)}
                        className="app-input"
                      />
                    </div>

                    <div className="min-w-0 space-y-2">
                      <label htmlFor={`${lineValues.id}-rate`} className="app-label">
                        Rate (PKR)
                      </label>
                      <input
                        id={`${lineValues.id}-rate`}
                        type="number"
                        min={0}
                        step="any"
                        inputMode="decimal"
                        value={lineValues.rate}
                        onChange={(event) => setLine(index, "rate", event.target.value)}
                        className="app-input"
                      />
                    </div>

                    <div className="min-w-0 space-y-2">
                      <p className="app-label">Cost per {unitLabel}</p>
                      <p className="flex min-h-11 items-center font-semibold tabular-nums">
                        {formatPKRRate(lineCost)}
                      </p>
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="small"
                      onClick={() =>
                        setValues((current) => ({
                          ...current,
                          lines: current.lines.filter((_, lineIndex) => lineIndex !== index),
                        }))
                      }
                    >
                      Remove
                    </Button>

                    {(material || lineError) && (
                      <p className={`col-span-2 text-xs desktop:col-span-6 ${lineError ? "text-danger" : "text-muted"}`}>
                        {lineError
                          ? lineError.join(" ")
                          : `Rate Log: ${formatPKR(material!.latestRate)} per ${material!.unit} on ${material!.rateDate}`}
                      </p>
                    )}
                  </fieldset>
                );
              })}
            </div>
          )}

          {errors.lines && (
            <p role="alert" className="text-sm text-danger">
              {errors.lines.join(" ")}
            </p>
          )}

          <Button type="button" variant="secondary" size="small" onClick={addLine}>
            Add Material Line
          </Button>

          <div className="app-form-grid">
            <FormField
              name="labourRate"
              label={`Labour rate per ${unitLabel} (PKR)`}
              required
              errors={errors.labourRate}
            >
              <input
                id="labourRate"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values.labourRate}
                onChange={(event) => set("labourRate", event.target.value)}
                className="app-input"
              />
            </FormField>

            <FormField
              name="otherRate"
              label={`Other rate per ${unitLabel} (PKR)`}
              description="Equipment, transport and overheads."
              errors={errors.otherRate}
            >
              <input
                id="otherRate"
                type="number"
                min={0}
                step="any"
                inputMode="decimal"
                value={values.otherRate}
                onChange={(event) => set("otherRate", event.target.value)}
                className="app-input"
              />
            </FormField>
          </div>
        </Card>
      )}

      <Card className="space-y-5">
        <CardHeader
          title="Calculated Cost"
          description="Updates as you type. Uses the same formula as the BOQ and cost reports."
        />

        <dl className="grid grid-cols-2 gap-4 text-sm tablet:grid-cols-3">
          {!values.isLumpSum && (
            <div>
              <dt className="app-description">Material cost per {unitLabel}</dt>
              <dd className="font-semibold tabular-nums">{formatPKRRate(cost.materialPerUnit)}</dd>
            </div>
          )}
          {!values.isLumpSum && (
            <div>
              <dt className="app-description">Quantity</dt>
              <dd className="font-semibold tabular-nums">
                {formatNumber(toNumber(values.quantity))} {unitLabel}
              </dd>
            </div>
          )}
          <div>
            <dt className="app-description">Material cost</dt>
            <dd className="font-semibold tabular-nums">{formatPKR(cost.materialCost)}</dd>
          </div>
          <div>
            <dt className="app-description">Labour cost</dt>
            <dd className="font-semibold tabular-nums">{formatPKR(cost.labourCost)}</dd>
          </div>
          <div>
            <dt className="app-description">Other cost</dt>
            <dd className="font-semibold tabular-nums">{formatPKR(cost.otherCost)}</dd>
          </div>
          <div>
            <dt className="app-description">Item total</dt>
            <dd className="text-lg font-bold tabular-nums">{formatPKR(cost.total)}</dd>
          </div>
          <div>
            <dt className="app-description">Share of BOQ</dt>
            <dd className="font-semibold tabular-nums">
              {sharePercent(cost.total, boqTotalWithoutItem + cost.total)}%
            </dd>
          </div>
        </dl>

        <div className="app-form-actions">
          <Button type="button" variant="secondary" onClick={onCancel}>
            Cancel
          </Button>
          <Button type="submit">Save Item</Button>
        </div>
      </Card>
    </form>
  );
}
