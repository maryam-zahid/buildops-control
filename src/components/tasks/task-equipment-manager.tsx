"use client";

import { useActionState, useState, useTransition } from "react";
import { useRouter } from "next/navigation";

import { allocateEquipmentAction, releaseEquipmentAction } from "@/actions/equipment.actions";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatusText from "@/components/ui/status-text";
import { equipmentStatusColors, equipmentStatusLabels } from "@/components/masters/equipment-labels";

import { formatDate } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { TaskEquipmentPanel } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

/* ========================================
   TASK EQUIPMENT (FR-10, LIVE)
   The Project Manager allocates machines from the company register to
   this task for a date range and releases them when done.
======================================== */

export default function TaskEquipmentManager({
  projectId,
  taskId,
  panel,
  canAllocate,
}: {
  projectId: string;
  taskId: string;
  panel: TaskEquipmentPanel;
  canAllocate: boolean;
}) {
  const router = useRouter();
  const [equipmentId, setEquipmentId] = useState("");
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await allocateEquipmentAction(projectId, taskId, previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);
  const [releaseState, setReleaseState] = useState<ActionState>(initialState);
  const [releasing, startTransition] = useTransition();

  const open = panel.allocations.filter((allocation) => !allocation.releasedAt);
  const released = panel.allocations.filter((allocation) => allocation.releasedAt);
  const chosen = panel.options.find((option) => option.id === equipmentId);

  function release(allocationId: string) {
    startTransition(async () => {
      const result = await releaseEquipmentAction(projectId, allocationId);
      setReleaseState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <Card className="space-y-5">
      <CardHeader
        title="Equipment"
        description="Machines from the company Equipment Register booked for this task."
        actions={<LinkButton href="/dashboard/procurement/equipment" variant="secondary" size="small">Register</LinkButton>}
      />

      <FormMessage state={releaseState} />

      {open.length === 0 ? (
        <p className="text-sm text-muted">No equipment is allocated to this task.</p>
      ) : (
        <ul className="divide-y divide-border text-sm">
          {open.map((allocation) => (
            <li key={allocation.id} className="flex flex-col gap-2 py-3 first:pt-0 tablet:flex-row tablet:items-center tablet:justify-between">
              <span>
                <span className="font-semibold">{allocation.code}</span> {allocation.name}
                <span className="block text-muted">
                  {formatDate(allocation.fromDate)} to {formatDate(allocation.toDate)} · allocated by {allocation.allocatedBy}
                </span>
              </span>
              <span className="flex items-center gap-3">
                <StatusText label={equipmentStatusLabels[allocation.status]} colorClass={equipmentStatusColors[allocation.status]} />
                {canAllocate && (
                  <Button type="button" variant="secondary" size="small" disabled={releasing} onClick={() => release(allocation.id)}>
                    Release
                  </Button>
                )}
              </span>
            </li>
          ))}
        </ul>
      )}

      {canAllocate && (
        <form action={action} className="space-y-4 border-t border-border pt-5">
          <h3 className="font-semibold">Assign Equipment</h3>
          <FormMessage state={state} />
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
            <FormField name="equipmentId" label="Equipment" required errors={state.errors?.equipmentId}>
              <select id="equipmentId" name="equipmentId" className="app-input" value={equipmentId} onChange={(event) => setEquipmentId(event.target.value)}>
                <option value="">Select equipment</option>
                {panel.options.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.code} {option.name} ({equipmentStatusLabels[option.status]})
                  </option>
                ))}
              </select>
            </FormField>
            <FormField name="fromDate" label="From" required errors={state.errors?.fromDate}>
              <input id="fromDate" name="fromDate" type="date" className="app-input" defaultValue={panel.defaultFrom ?? ""} />
            </FormField>
            <FormField name="toDate" label="To" required errors={state.errors?.toDate}>
              <input id="toDate" name="toDate" type="date" className="app-input" defaultValue={panel.defaultTo ?? ""} />
            </FormField>
          </div>
          {chosen && chosen.busy.length > 0 && (
            <div className="text-sm">
              <p className="font-medium">{chosen.code} is already booked:</p>
              <ul className="list-disc pl-5 text-muted">
                {chosen.busy.map((booking) => (
                  <li key={`${booking.fromDate}-${booking.label}`}>
                    {formatDate(booking.fromDate)} to {formatDate(booking.toDate)}: {booking.label}
                  </li>
                ))}
              </ul>
            </div>
          )}
          {panel.options.length === 0 && <p className="text-sm text-muted">No equipment is free to allocate. Machines under repair or retired are not listed.</p>}
          <div className="flex justify-end">
            <Button type="submit" disabled={pending || panel.options.length === 0}>
              {pending ? "Allocating..." : "Assign Equipment"}
            </Button>
          </div>
        </form>
      )}

      {released.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium">Released equipment ({released.length})</summary>
          <ul className="mt-2 space-y-1 text-muted">
            {released.map((allocation) => (
              <li key={allocation.id}>
                {allocation.code} {allocation.name}: {formatDate(allocation.fromDate)} to {formatDate(allocation.toDate)}, released by {allocation.releasedBy}
              </li>
            ))}
          </ul>
        </details>
      )}
    </Card>
  );
}
