"use client";

import { useActionState, useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import {
  markEquipmentRepairedAction,
  recordEquipmentBreakdownAction,
  saveEquipmentAction,
  setEquipmentActiveAction,
} from "@/actions/equipment.actions";

import Button, { LinkButton } from "@/components/ui/button";
import Card, { CardHeader } from "@/components/ui/card";
import DataList from "@/components/ui/data-list";
import DetailList from "@/components/ui/detail-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter } from "@/components/ui/filter-controls";
import FormField from "@/components/ui/form-field";
import FormMessage from "@/components/ui/form-message";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import { equipmentStatusColors, equipmentStatusLabels } from "@/components/masters/equipment-labels";

import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";

import type { ActionState } from "@/types/action.types";
import type { EquipmentDetail, EquipmentItem } from "@/types/master-data.types";

const initialState: ActionState = { success: false, message: "" };

const dateTimeFormatter = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Karachi" });

/* ========================================
   EQUIPMENT REGISTER (LIVE)
   Company-wide. The Procurement Officer adds equipment, records
   breakdowns and repairs; everyone with procurement access can view.
======================================== */

export function EquipmentStatus({ equipment }: { equipment: Pick<EquipmentItem, "status" | "isActive"> }) {
  if (!equipment.isActive) {
    return <StatusText label="Retired" colorClass="text-muted" />;
  }

  return <StatusText label={equipmentStatusLabels[equipment.status]} colorClass={equipmentStatusColors[equipment.status]} />;
}

function rentText(equipment: EquipmentItem) {
  return equipment.ownership === "RENTED" ? `Rented · ${formatPKR(equipment.dailyRent ?? 0)}/day` : "Owned";
}

function EquipmentForm({ equipment, onDone }: { equipment: EquipmentItem | null; onDone: () => void }) {
  const router = useRouter();
  const [ownership, setOwnership] = useState(equipment?.ownership ?? "OWNED");
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await saveEquipmentAction(equipment?.id ?? null, previous, formData);

    if (result.success) {
      router.refresh();
      if (equipment) onDone();
    }

    return result;
  }, initialState);

  return (
    <Card>
      <CardHeader
        title={equipment ? `Edit ${equipment.code}` : "Add Equipment"}
        description="Equipment is shared by all projects. Codes (EQ-0001) are given automatically."
        actions={equipment && (
          <Button type="button" variant="ghost" size="small" onClick={onDone}>
            Cancel
          </Button>
        )}
      />
      <form action={action} className="space-y-4">
        <FormMessage state={state} />
        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-3">
          <FormField name="name" label="Equipment Name" required errors={state.errors?.name}>
            <input id="name" name="name" className="app-input" defaultValue={equipment?.name} placeholder="Concrete mixer" />
          </FormField>
          <FormField name="ownership" label="Ownership" required errors={state.errors?.ownership}>
            <select id="ownership" name="ownership" className="app-input" value={ownership} onChange={(event) => setOwnership(event.target.value as "OWNED" | "RENTED")}>
              <option value="OWNED">Owned</option>
              <option value="RENTED">Rented</option>
            </select>
          </FormField>
          <FormField
            name="dailyRent"
            label="Daily Rent (PKR)"
            required={ownership === "RENTED"}
            description={ownership === "OWNED" ? "Optional for owned equipment." : undefined}
            errors={state.errors?.dailyRent}
          >
            <input id="dailyRent" name="dailyRent" type="number" min="0" step="1" className="app-input" defaultValue={equipment?.dailyRent ?? ""} />
          </FormField>
        </div>
        <div className="flex justify-end">
          <Button type="submit" disabled={pending}>
            {pending ? "Saving..." : equipment ? "Save Changes" : "Add Equipment"}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function EquipmentRegister({ equipment, canManage }: { equipment: EquipmentItem[]; canManage: boolean }) {
  const [editing, setEditing] = useState<EquipmentItem | null>(null);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");

  const term = search.trim().toLowerCase();
  const filtered = equipment.filter(
    (item) =>
      (status === "ALL" || (status === "RETIRED" ? !item.isActive : item.isActive && item.status === status)) &&
      (!term || `${item.code} ${item.name}`.toLowerCase().includes(term))
  );
  const active = equipment.filter((item) => item.isActive);

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Equipment statistics"
        statistics={[
          { label: "Equipment", value: active.length, description: `${active.filter((item) => item.ownership === "RENTED").length} rented` },
          { label: "Available", value: active.filter((item) => item.status === "AVAILABLE").length, description: "Free to allocate", tone: "success" },
          { label: "In use", value: active.filter((item) => item.status === "IN_USE").length, description: "Allocated to tasks" },
          { label: "Under repair", value: active.filter((item) => item.status === "UNDER_REPAIR").length, description: "Breakdown open", tone: "danger" },
        ]}
      />

      {canManage && (editing ? (
        <EquipmentForm key={editing.id} equipment={editing} onDone={() => setEditing(null)} />
      ) : (
        <EquipmentForm key="new" equipment={null} onDone={() => undefined} />
      ))}

      <FilterBar
        resultText={`Showing ${filtered.length} of ${equipment.length} machines`}
        canReset={status !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setSearch("");
        }}
      >
        <SelectFilter
          id="eq-status"
          label="Status"
          value={status}
          allLabel="All statuses"
          options={[
            { value: "AVAILABLE", label: "Available" },
            { value: "IN_USE", label: "In use" },
            { value: "UNDER_REPAIR", label: "Under repair" },
            { value: "RETIRED", label: "Retired" },
          ]}
          onChange={setStatus}
        />
        <SearchFilter id="eq-search" placeholder="Code or name" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Equipment"
        rows={filtered}
        rowKey={(item) => item.id}
        title={(item) => `${item.code} ${item.name}`}
        status={(item) => <EquipmentStatus equipment={item} />}
        emptyTitle={equipment.length === 0 ? "No equipment yet" : "No matching equipment"}
        emptyDescription={equipment.length === 0 ? "The Procurement Officer adds the first machine above." : "Try another filter."}
        columns={[
          { key: "code", header: "Code", cell: (item) => <span className="font-semibold">{item.code}</span> },
          { key: "name", header: "Equipment", cell: (item) => item.name },
          { key: "ownership", header: "Ownership", mobile: true, cell: rentText },
          { key: "status", header: "Status", cell: (item) => <EquipmentStatus equipment={item} /> },
        ]}
        actions={(item) => (
          <>
            <LinkButton href={`/dashboard/procurement/equipment/${item.id}`} variant="secondary" size="small">
              View
            </LinkButton>
            {canManage && (
              <Button type="button" variant="secondary" size="small" onClick={() => setEditing(item)}>
                Edit
              </Button>
            )}
          </>
        )}
      />
    </div>
  );
}

function NoteForm({
  title,
  description,
  submitLabel,
  action: serverAction,
  danger,
}: {
  title: string;
  description: string;
  submitLabel: string;
  action: (previous: ActionState, formData: FormData) => Promise<ActionState>;
  danger?: boolean;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(async (previous: ActionState, formData: FormData) => {
    const result = await serverAction(previous, formData);
    if (result.success) router.refresh();
    return result;
  }, initialState);

  return (
    <Card>
      <CardHeader title={title} description={description} />
      <form action={action} className="space-y-4">
        <FormMessage state={state} />
        <FormField name="note" label="Note" required errors={state.errors?.note}>
          <textarea id="note" name="note" rows={3} className="app-input" />
        </FormField>
        <div className="flex justify-end">
          <Button type="submit" variant={danger ? "danger" : "primary"} disabled={pending}>
            {pending ? "Saving..." : submitLabel}
          </Button>
        </div>
      </form>
    </Card>
  );
}

export function EquipmentProfile({ equipment, canManage }: { equipment: EquipmentDetail; canManage: boolean }) {
  const router = useRouter();
  const [toggleState, setToggleState] = useState<ActionState>(initialState);
  const [toggling, startTransition] = useTransition();

  function toggle() {
    startTransition(async () => {
      const result = await setEquipmentActiveAction(equipment.id, !equipment.isActive);
      setToggleState(result);
      if (result.success) router.refresh();
    });
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <Card>
        <CardHeader
          title={`${equipment.code} ${equipment.name}`}
          actions={
            <div className="flex flex-wrap gap-2">
              {canManage && (equipment.isActive ? equipment.status === "AVAILABLE" : true) && (
                <Button type="button" variant="ghost" size="small" disabled={toggling} onClick={toggle}>
                  {equipment.isActive ? "Retire" : "Return to Service"}
                </Button>
              )}
              <LinkButton href="/dashboard/procurement/equipment" variant="secondary" size="small">
                Back to Equipment
              </LinkButton>
            </div>
          }
        />
        <div className="space-y-4">
          <FormMessage state={toggleState} />
          <DetailList
            items={[
              { label: "Status", value: <EquipmentStatus equipment={equipment} /> },
              { label: "Ownership", value: rentText(equipment) },
            ]}
          />
        </div>
      </Card>

      {canManage && equipment.isActive && equipment.status !== "UNDER_REPAIR" && (
        <NoteForm
          title="Report Breakdown"
          description="The machine goes under repair and cannot be allocated until it is marked repaired."
          submitLabel="Report Breakdown"
          action={recordEquipmentBreakdownAction.bind(null, equipment.id)}
          danger
        />
      )}

      {canManage && equipment.status === "UNDER_REPAIR" && (
        <NoteForm
          title="Mark Repaired"
          description="Write what was fixed. If the breakdown was a false alarm, say so in the note."
          submitLabel="Mark Repaired"
          action={markEquipmentRepairedAction.bind(null, equipment.id)}
        />
      )}

      <Card>
        <CardHeader title="Task Bookings" description="Allocations made by Project Managers on task pages." />
        {equipment.bookings.length === 0 ? (
          <p className="text-sm text-muted">This equipment has not been allocated to any task.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {equipment.bookings.map((booking) => (
              <li key={booking.id} className="flex flex-col gap-1 py-3 first:pt-0 tablet:flex-row tablet:justify-between">
                <span>
                  {booking.visible && booking.projectId && booking.taskId ? (
                    <Link className="font-semibold underline-offset-2 hover:underline" href={`/dashboard/projects/${booking.projectId}/tasks/${booking.taskId}`}>
                      {booking.taskName}
                    </Link>
                  ) : (
                    <span className="font-semibold">Another project</span>
                  )}
                  {booking.projectName && <span className="text-muted"> · {booking.projectName}</span>}
                  <span className="block text-muted">
                    {formatDate(booking.fromDate)} to {formatDate(booking.toDate)}
                    {booking.allocatedBy && ` · allocated by ${booking.allocatedBy}`}
                  </span>
                </span>
                <span className={booking.releasedAt ? "text-muted" : "font-semibold text-info"}>
                  {booking.releasedAt ? `Released ${formatDate(booking.releasedAt)}` : "Booked"}
                </span>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Card>
        <CardHeader title="Breakdown and Repair History" />
        {equipment.events.length === 0 ? (
          <p className="text-sm text-muted">No breakdowns recorded.</p>
        ) : (
          <ul className="divide-y divide-border text-sm">
            {equipment.events.map((event) => (
              <li key={event.id} className="space-y-1 py-3 first:pt-0">
                <p>
                  <span className={event.type === "BREAKDOWN" ? "font-semibold text-danger" : "font-semibold text-success"}>
                    {event.type === "BREAKDOWN" ? "Breakdown" : "Repaired"}
                  </span>{" "}
                  · {dateTimeFormatter.format(new Date(event.createdAt))} · {event.recordedBy}
                  {event.siteIssueCode && <> · site issue {event.siteIssueCode}</>}
                </p>
                <p className="text-muted">{event.note}</p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
