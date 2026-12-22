"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import { FormErrorSummary, SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";
import LineItemsEditor, { type EditableLine } from "@/components/purchasing/line-items-editor";

import { todayInPakistan, addDays } from "@/lib/dates";
import { validatePurchaseOrder } from "@/lib/purchasing";
import { formatNumber } from "@/constants/format";
import { createPurchaseOrder, latestRate, stockRows } from "@/demo/procurement";

/* R4 New Purchase Order, usually from an approved material request
   (?mr=MR-0031): lines, quantities and the latest Rate Log rates are
   suggested. The order is created as a Draft in the demo state. */

export default function PurchaseOrderForm({
  projectId,
  mrCode,
  creatorName,
}: {
  projectId: string;
  mrCode: string | null;
  creatorName: string;
}) {
  const router = useRouter();
  const { state, update } = useProcurementDemo(projectId);
  const request = mrCode ? state.requests.find((item) => item.code === mrCode) : undefined;
  const firstMaterial = request?.lines[0]?.materialId;
  const suggestedSupplier = state.suppliers.find((supplier) => supplier.isActive && firstMaterial && supplier.materialIds.includes(firstMaterial));

  const [supplierId, setSupplierId] = useState(suggestedSupplier?.id ?? "");
  const [expectedOn, setExpectedOn] = useState(() => addDays(todayInPakistan(), 7));
  const [note, setNote] = useState("");
  const [lines, setLines] = useState<EditableLine[]>(
    request
      ? request.lines.map((line, index) => ({
          key: `line-${index}`,
          materialId: line.materialId,
          quantity: String(line.quantity),
          rate: String(latestRate(state, line.materialId)),
        }))
      : [{ key: "line-0", materialId: "", quantity: "", rate: "" }]
  );
  const [errors, setErrors] = useState<Record<string, string>>({});

  if (mrCode && (!request || request.status !== "APPROVED")) {
    return (
      <EmptyState
        title="This request cannot be ordered"
        description={
          request
            ? `${request.code} is ${request.poCode ? `already on ${request.poCode}` : "not approved"}. Only approved requests without a PO can be ordered.`
            : `${mrCode} was not found in this project.`
        }
      />
    );
  }

  const supplier = state.suppliers.find((item) => item.id === supplierId);
  const stock = stockRows(state);

  function submit() {
    const orderDate = todayInPakistan();
    const parsed = lines
      .filter((line) => line.materialId)
      .map((line) => ({ materialId: line.materialId, quantity: Number(line.quantity), rate: Number(line.rate) }));
    const nextErrors = validatePurchaseOrder({ supplierId, orderDate, expectedOn, lines: parsed });

    if (lines.some((line) => !line.materialId)) {
      nextErrors.lines = "Choose a material on every line or remove the empty line.";
    }

    const materials = parsed.map((line) => line.materialId);

    if (new Set(materials).size !== materials.length) {
      nextErrors.lines = "Each material can appear only once.";
    }

    setErrors(nextErrors);

    if (Object.keys(nextErrors).length > 0) {
      return;
    }

    const result = createPurchaseOrder(state, {
      supplierId,
      mrCode: request?.code ?? null,
      orderDate,
      expectedOn,
      lines: parsed,
      note: note.trim() || null,
      createdByName: creatorName,
    });

    update(() => result.state);
    router.push(`/dashboard/procurement/purchase-orders/${result.code}?project=${projectId}&created=1`);
  }

  return (
    <Card className="min-w-0 space-y-6">
      <CardHeader
        title={request ? `Purchase order for ${request.code}` : "Purchase order details"}
        description={
          request
            ? `Lines and quantities are copied from ${request.code}; rates are the latest Rate Log entries.`
            : "A direct order without a material request."
        }
      />

      <div className="grid grid-cols-1 gap-5 tablet:grid-cols-2">
        <SelectInput
          name="supplierId"
          label="Supplier"
          required
          value={supplierId}
          onChange={setSupplierId}
          placeholder="Select supplier"
          options={state.suppliers.filter((item) => item.isActive).map((item) => ({ value: item.id, label: `${item.name} · ${item.category}` }))}
          description={supplier ? `${supplier.contactName} · ${supplier.phone}` : "Only active suppliers are listed."}
          error={errors.supplierId}
        />
        <TextInput
          name="expectedOn"
          label="Expected delivery"
          type="date"
          required
          value={expectedOn}
          onChange={setExpectedOn}
          error={errors.expectedOn}
        />
      </div>

      <LineItemsEditor
        lines={lines}
        onChange={setLines}
        errors={errors}
        suggestedRate={(materialId) => latestRate(state, materialId)}
        hint={(materialId) => {
          const row = stock.find((item) => item.material.id === materialId);
          return row ? `In stock: ${formatNumber(row.available)} ${row.material.unit} · latest rate PKR ${formatNumber(latestRate(state, materialId))}` : null;
        }}
      />

      <TextArea name="note" label="Note to supplier" value={note} onChange={setNote} description="Delivery instructions, optional." />

      <FormErrorSummary show={Object.keys(errors).length > 0} />

      <div className="flex flex-col-reverse gap-3 border-t border-border pt-5 tablet:flex-row tablet:justify-end">
        <LinkButton href={`/dashboard/procurement/purchase-orders?project=${projectId}`} variant="secondary">
          Cancel
        </LinkButton>
        <Button type="button" onClick={submit}>
          Create Draft PO
        </Button>
      </div>
    </Card>
  );
}
