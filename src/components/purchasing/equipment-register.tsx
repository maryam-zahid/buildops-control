"use client";

import { useState } from "react";

import Button from "@/components/ui/button";
import DataList from "@/components/ui/data-list";
import FilterBar from "@/components/ui/filter-bar";
import { SearchFilter, SelectFilter, optionsFrom } from "@/components/ui/filter-controls";
import FormDialog from "@/components/ui/form-dialog";
import HistoryList from "@/components/ui/history-list";
import { SelectInput, TextArea, TextInput } from "@/components/ui/inputs";
import StatGrid from "@/components/ui/stat-grid";
import StatusText from "@/components/ui/status-text";
import DemoResultMessage from "@/components/demo/demo-result-message";
import { useProcurementDemo } from "@/components/demo/demo-project-data-provider";

import { addDays, todayInPakistan } from "@/lib/dates";
import { canEquipment, nextEquipmentStatus, validateAllocation, type EquipmentAction } from "@/lib/purchasing";
import { formatPKR } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { addEquipment, equipmentStatusColors, equipmentStatusLabels, updateEquipment } from "@/demo/procurement";
import { demoTasks } from "@/demo/tasks";

import type { EquipmentItem } from "@/types/procurement.types";

/* R8 Equipment Register: AVAILABLE → IN_USE (allocate) → AVAILABLE
   (release); breakdown → UNDER_REPAIR → AVAILABLE (repaired). */

type DialogState = { action: EquipmentAction | "ADD" | "HISTORY"; item: EquipmentItem | null } | null;

const actionLabels: Record<EquipmentAction, string> = {
  ALLOCATE: "Allocate",
  RELEASE: "Release",
  BREAKDOWN: "Report Breakdown",
  REPAIRED: "Mark Repaired",
};

const currentAllocation = (item: EquipmentItem) => item.allocations.find((allocation) => !allocation.releasedOn) ?? null;

export default function EquipmentRegister({
  projectId,
  canManage,
  userName,
}: {
  projectId: string;
  canManage: boolean;
  userName: string;
}) {
  const { state, update } = useProcurementDemo(projectId);
  const [status, setStatus] = useState("ALL");
  const [search, setSearch] = useState("");
  const [dialog, setDialog] = useState<DialogState>(null);
  const [form, setForm] = useState({ taskName: "", from: "", to: "", note: "", code: "", name: "", ownership: "OWNED", dailyRent: "" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [message, setMessage] = useState<string | null>(null);

  const items = state.equipment;
  const filtered = items.filter((item) => {
    const term = search.trim().toLowerCase();
    const task = currentAllocation(item)?.taskName ?? "";

    return (status === "ALL" || item.status === status) && (!term || `${item.code} ${item.name} ${task}`.toLowerCase().includes(term));
  });
  const count = (value: EquipmentItem["status"]) => items.filter((item) => item.status === value).length;
  const dailyRent = items.filter((item) => item.ownership === "RENTED" && item.status === "IN_USE").reduce((sum, item) => sum + (item.dailyRent ?? 0), 0);

  function openDialog(action: NonNullable<DialogState>["action"], item: EquipmentItem | null) {
    const today = todayInPakistan();
    setErrors({});
    setForm({ taskName: "", from: today, to: addDays(today, 5), note: "", code: "", name: "", ownership: "OWNED", dailyRent: "" });
    setDialog({ action, item });
  }

  function submit() {
    if (!dialog) {
      return;
    }

    const today = todayInPakistan();
    const { action, item } = dialog;

    if (action === "ADD") {
      const nextErrors: Record<string, string> = {};

      if (!/^[A-Z]{2}-[A-Z0-9]{1,3}$/.test(form.code.trim().toUpperCase())) {
        nextErrors.code = "Use a code like CM-03.";
      } else if (items.some((existing) => existing.code === form.code.trim().toUpperCase())) {
        nextErrors.code = "This code is already in the register.";
      }

      if (form.name.trim().length < 3) {
        nextErrors.name = "Enter the equipment name.";
      }

      if (form.ownership === "RENTED" && !(Number(form.dailyRent) > 0)) {
        nextErrors.dailyRent = "Enter the daily rent for rented equipment.";
      }

      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }

      const code = form.code.trim().toUpperCase();

      update((current) =>
        addEquipment(current, {
          id: `eq-new-${code}`,
          code,
          name: form.name.trim(),
          ownership: form.ownership as EquipmentItem["ownership"],
          dailyRent: form.ownership === "RENTED" ? Number(form.dailyRent) : null,
          status: "AVAILABLE",
          allocations: [],
          repairNote: null,
          history: [{ date: today, text: `Added to the register by ${userName}` }],
        })
      );
      setMessage(`${code} is shown as Available.`);
      setDialog(null);
      return;
    }

    if (!item || action === "HISTORY") {
      setDialog(null);
      return;
    }

    if (action === "ALLOCATE") {
      const nextErrors = validateAllocation(form);
      setErrors(nextErrors);

      if (Object.keys(nextErrors).length > 0) {
        return;
      }
    }

    if ((action === "BREAKDOWN" || action === "REPAIRED") && form.note.trim().length < 5) {
      setErrors({ note: action === "BREAKDOWN" ? "Describe the fault (at least 5 characters)." : "Describe the repair (at least 5 characters)." });
      return;
    }

    update((current) =>
      updateEquipment(current, item.id, (equipment) => {
        const open = currentAllocation(equipment);
        const allocations =
          action === "ALLOCATE"
            ? [{ taskName: form.taskName, from: form.from, to: form.to, releasedOn: null }, ...equipment.allocations]
            : open && (action === "RELEASE" || action === "BREAKDOWN")
              ? equipment.allocations.map((allocation) => (allocation === open ? { ...allocation, releasedOn: today } : allocation))
              : equipment.allocations;
        const text = {
          ALLOCATE: `Allocated to ${form.taskName} (${formatDate(form.from)} – ${formatDate(form.to)}) by ${userName}`,
          RELEASE: `Released from ${open?.taskName ?? "task"} by ${userName}`,
          BREAKDOWN: `Breakdown: ${form.note.trim()}`,
          REPAIRED: `Repaired: ${form.note.trim()}`,
        }[action];

        return {
          ...equipment,
          status: nextEquipmentStatus(action),
          allocations,
          repairNote: action === "BREAKDOWN" ? form.note.trim() : action === "REPAIRED" ? null : equipment.repairNote,
          history: [{ date: today, text }, ...equipment.history],
        };
      })
    );
    setMessage(`${item.code} is shown as ${equipmentStatusLabels[nextEquipmentStatus(action)]}. Task readiness uses this status.`);
    setDialog(null);
  }

  const item = dialog?.item ?? null;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <StatGrid
        label="Equipment statistics"
        statistics={[
          { label: "Available", value: count("AVAILABLE"), description: "Ready to allocate", tone: "success" },
          { label: "In Use", value: count("IN_USE"), description: "Allocated to tasks" },
          { label: "Under Repair", value: count("UNDER_REPAIR"), description: "Blocks tasks that need it", tone: count("UNDER_REPAIR") ? "danger" : "default" },
          { label: "Rent per Day", value: formatPKR(dailyRent), description: "Rented equipment in use", tone: "warning" },
        ]}
      />

      {canManage && (
        <div className="flex justify-end">
          <Button type="button" onClick={() => openDialog("ADD", null)}>
            Add Equipment
          </Button>
        </div>
      )}

      <DemoResultMessage message={message} />

      <FilterBar
        resultText={`Showing ${filtered.length} of ${items.length} items`}
        canReset={status !== "ALL" || search !== ""}
        onReset={() => {
          setStatus("ALL");
          setSearch("");
        }}
      >
        <SelectFilter id="eq-status" label="Status" value={status} allLabel="All statuses" options={optionsFrom(equipmentStatusLabels)} onChange={setStatus} />
        <SearchFilter id="eq-search" placeholder="Code, name or task" value={search} onChange={setSearch} />
      </FilterBar>

      <DataList
        label="Equipment"
        rows={filtered}
        rowKey={(equipment) => equipment.id}
        title={(equipment) => `${equipment.code} ${equipment.name}`}
        status={(equipment) => <StatusText label={equipmentStatusLabels[equipment.status]} colorClass={equipmentStatusColors[equipment.status]} />}
        emptyTitle="No matching equipment"
        columns={[
          { key: "code", header: "Code", cell: (equipment) => <span className="font-semibold">{equipment.code}</span> },
          { key: "name", header: "Name", cell: (equipment) => equipment.name },
          {
            key: "own",
            header: "Ownership",
            mobile: true,
            cell: (equipment) => (equipment.ownership === "RENTED" ? `Rented · ${formatPKR(equipment.dailyRent ?? 0)}/day` : "Owned"),
          },
          {
            key: "task",
            header: "Allocated to",
            mobile: true,
            cell: (equipment) => {
              const allocation = currentAllocation(equipment);
              return allocation ? `${allocation.taskName} (until ${formatDate(allocation.to)})` : equipment.repairNote ?? "—";
            },
          },
          {
            key: "status",
            header: "Status",
            cell: (equipment) => <StatusText label={equipmentStatusLabels[equipment.status]} colorClass={equipmentStatusColors[equipment.status]} />,
          },
        ]}
        actions={(equipment) => (
          <>
            {canManage &&
              (["ALLOCATE", "RELEASE", "BREAKDOWN", "REPAIRED"] as const)
                .filter((action) => canEquipment(equipment.status, action))
                .map((action) => (
                  <Button key={action} type="button" size="small" variant={action === "BREAKDOWN" ? "danger" : "secondary"} onClick={() => openDialog(action, equipment)}>
                    {actionLabels[action]}
                  </Button>
                ))}
            <Button type="button" size="small" variant="ghost" onClick={() => openDialog("HISTORY", equipment)}>
              History
            </Button>
          </>
        )}
      />

      <FormDialog
        open={dialog !== null}
        title={
          dialog?.action === "ADD"
            ? "Add Equipment"
            : dialog?.action === "HISTORY"
              ? `${item?.code} History`
              : `${dialog ? actionLabels[dialog.action as EquipmentAction] : ""} · ${item?.code}`
        }
        submitLabel={dialog?.action === "HISTORY" ? "Close" : dialog?.action === "ADD" ? "Add Equipment" : dialog ? actionLabels[dialog.action as EquipmentAction] : "Save"}
        onSubmit={submit}
        onCancel={() => setDialog(null)}
      >
        {dialog?.action === "HISTORY" && item && <HistoryList entries={item.history} />}

        {dialog?.action === "ADD" && (
          <>
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <TextInput name="eq-code" label="Code" required placeholder="CM-03" value={form.code} onChange={(code) => setForm({ ...form, code })} error={errors.code} />
              <TextInput name="eq-name" label="Name" required value={form.name} onChange={(name) => setForm({ ...form, name })} error={errors.name} />
              <SelectInput name="eq-own" label="Ownership" value={form.ownership} onChange={(ownership) => setForm({ ...form, ownership })} options={[{ value: "OWNED", label: "Owned" }, { value: "RENTED", label: "Rented" }]} />
              {form.ownership === "RENTED" && (
                <TextInput name="eq-rent" label="Daily rent (PKR)" type="number" required value={form.dailyRent} onChange={(dailyRent) => setForm({ ...form, dailyRent })} error={errors.dailyRent} />
              )}
            </div>
          </>
        )}

        {dialog?.action === "ALLOCATE" && (
          <>
            <SelectInput
              name="eq-task"
              label="Task"
              required
              value={form.taskName}
              onChange={(taskName) => setForm({ ...form, taskName })}
              placeholder="Select task"
              options={demoTasks.filter((task) => task.status !== "COMPLETED").map((task) => ({ value: task.name, label: `${task.code} ${task.name}` }))}
              error={errors.taskName}
            />
            <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <TextInput name="eq-from" label="From" type="date" required value={form.from} onChange={(from) => setForm({ ...form, from })} error={errors.from} />
              <TextInput name="eq-to" label="To" type="date" required value={form.to} onChange={(to) => setForm({ ...form, to })} error={errors.to} />
            </div>
          </>
        )}

        {dialog?.action === "RELEASE" && item && (
          <p className="text-sm">
            {item.code} will be released from {currentAllocation(item)?.taskName} and shown as Available.
          </p>
        )}

        {(dialog?.action === "BREAKDOWN" || dialog?.action === "REPAIRED") && (
          <TextArea
            name="eq-note"
            label={dialog.action === "BREAKDOWN" ? "Fault description" : "Repair details"}
            required
            value={form.note}
            onChange={(note) => setForm({ ...form, note })}
            error={errors.note}
            description={dialog.action === "BREAKDOWN" ? "Any current allocation is released. Tasks that need this item show as Blocked." : undefined}
          />
        )}
      </FormDialog>
    </div>
  );
}
