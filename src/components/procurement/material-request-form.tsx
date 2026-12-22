"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { validateMaterialRequest } from "@/lib/stock";
import { formatNumber } from "@/constants/format";
import { demoMaterials } from "@/demo/materials";
import { addMaterialRequest, stockRows } from "@/demo/procurement";

/* R3 New Material Request. Shows available stock and the 7-day need
   for each material. Demo: the request goes into the shared project
   demo state as Pending approval; nothing is saved. */

type Line = { key: number; materialId: string; quantity: string };

const todayInPakistan = () =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi" }).format(new Date());

export default function MaterialRequestForm({
  projectId,
  requesterName,
  copyFromId,
}: {
  projectId: string;
  requesterName: string;
  copyFromId: string | null;
}) {
  const router = useRouter();
  const { state, update } = useProcurementDemo(projectId);
  const rows = stockRows(state);
  const source = state.requests.find((request) => request.id === copyFromId);

  const [neededBy, setNeededBy] = useState("");
  const [reason, setReason] = useState(source?.reason ?? "");
  const [lines, setLines] = useState<Line[]>(
    source
      ? source.lines.map((line, index) => ({ key: index + 1, materialId: line.materialId, quantity: String(line.quantity) }))
      : [{ key: 1, materialId: "", quantity: "" }]
  );
  const [nextKey, setNextKey] = useState(lines.length + 1);
  const [errors, setErrors] = useState<Record<string, string>>({});

  const listHref = `/dashboard/procurement/material-requests?project=${projectId}`;

  function setLine(key: number, field: "materialId" | "quantity", value: string) {
    setLines((current) => current.map((line) => (line.key === key ? { ...line, [field]: value } : line)));
    setErrors({});
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const parsed = lines.map((line) => ({ materialId: line.materialId, quantity: Number(line.quantity) }));
    const nextErrors = validateMaterialRequest(neededBy, todayInPakistan(), parsed);

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const { state: next, id } = addMaterialRequest(state, {
      date: todayInPakistan(),
      neededBy,
      reason: reason.trim() || null,
      status: "PENDING_APPROVAL",
      requestedByName: requesterName,
      decidedByName: null,
      decidedAt: null,
      decisionNote: null,
      poCode: null,
      lines: parsed.map((line) => ({
        ...line,
        availableAtRequest: rows.find((row) => row.material.id === line.materialId)?.available ?? 0,
      })),
    });

    update(() => next);
    router.push(`/dashboard/procurement/material-requests/${id}?project=${projectId}&created=1`);
  }

  return (
    <form noValidate onSubmit={handleSubmit} className="min-w-0 space-y-6">
      <Card className="space-y-5">
        <CardHeader title="Request Details" />

        <div className="app-form-grid">
          <FormField
            name="neededBy"
            label="Needed by"
            required
            description="Must be today or later."
            errors={errors.neededBy ? [errors.neededBy] : undefined}
          >
            <input
              id="neededBy"
              type="date"
              value={neededBy}
              onChange={(event) => {
                setNeededBy(event.target.value);
                setErrors({});
              }}
              aria-invalid={Boolean(errors.neededBy)}
              className="app-input"
            />
          </FormField>

          <FormField name="reason" label="Reason">
            <input
              id="reason"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              maxLength={200}
              className="app-input"
            />
          </FormField>
        </div>
      </Card>

      <Card className="space-y-5">
        <CardHeader title="Items" description="Available stock and the next 7 days' need are shown for each material." />

        {errors.items && (
          <p role="alert" className="text-sm text-danger">
            {errors.items}
          </p>
        )}

        <div className="space-y-4">
          {lines.map((line, index) => {
            const row = rows.find((candidate) => candidate.material.id === line.materialId);
            const lineError = errors[`line-${index}`];

            return (
              <fieldset
                key={line.key}
                className="grid grid-cols-1 gap-3 rounded-lg border border-border p-4 tablet:grid-cols-2 desktop:grid-cols-[2fr_1fr_1fr_1fr_auto] desktop:items-end"
              >
                <legend className="sr-only">Item {index + 1}</legend>

                <div className="min-w-0 space-y-2">
                  <label htmlFor={`line-${line.key}-material`} className="app-label">
                    Material
                  </label>
                  <select
                    id={`line-${line.key}-material`}
                    value={line.materialId}
                    onChange={(event) => setLine(line.key, "materialId", event.target.value)}
                    aria-invalid={Boolean(lineError)}
                    className="app-input"
                  >
                    <option value="" disabled>
                      Select material
                    </option>
                    {demoMaterials.map((material) => (
                      <option key={material.id} value={material.id}>
                        {material.name} ({material.unit})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="min-w-0 space-y-2">
                  <p className="app-label">Available stock</p>
                  <p className={`flex min-h-11 items-center font-semibold tabular-nums ${row && row.shortBy > 0 ? "text-danger" : ""}`}>
                    {row ? `${formatNumber(row.available)} ${row.material.unit}` : "—"}
                  </p>
                </div>

                <div className="min-w-0 space-y-2">
                  <p className="app-label">Needed (7 days)</p>
                  <p className="flex min-h-11 items-center tabular-nums">
                    {row ? `${formatNumber(row.need)} ${row.material.unit}` : "—"}
                  </p>
                </div>

                <div className="min-w-0 space-y-2">
                  <label htmlFor={`line-${line.key}-quantity`} className="app-label">
                    Quantity
                  </label>
                  <input
                    id={`line-${line.key}-quantity`}
                    type="number"
                    min={0}
                    step="any"
                    inputMode="decimal"
                    value={line.quantity}
                    onChange={(event) => setLine(line.key, "quantity", event.target.value)}
                    aria-invalid={Boolean(lineError)}
                    className="app-input"
                  />
                </div>

                <Button
                  type="button"
                  variant="ghost"
                  size="small"
                  disabled={lines.length === 1}
                  onClick={() => setLines((current) => current.filter((candidate) => candidate.key !== line.key))}
                >
                  Remove
                </Button>

                {lineError && (
                  <p className="text-sm text-danger tablet:col-span-2 desktop:col-span-5">{lineError}</p>
                )}
              </fieldset>
            );
          })}
        </div>

        <Button
          type="button"
          variant="secondary"
          size="small"
          onClick={() => {
            setLines((current) => [...current, { key: nextKey, materialId: "", quantity: "" }]);
            setNextKey((key) => key + 1);
          }}
        >
          Add Item
        </Button>

        <p className="text-sm text-muted">A material can appear only once in a request.</p>

        <div className="app-form-actions">
          <LinkButton href={listHref} variant="secondary">
            Cancel
          </LinkButton>
          <Button type="submit">Submit for Approval</Button>
        </div>
      </Card>
    </form>
  );
}
