import { maxDate } from "@/lib/dates";
import { drawingState, materialCheck, readinessStatus, worstCheck, type CheckState, type ReadinessStatus } from "@/lib/project-rules";
import { outstandingLines } from "@/lib/purchasing";
import { getDemoMaterial } from "@/demo/materials";
import { createProcurementState, openPurchaseOrders, receiptsFor, stockRows } from "@/demo/procurement";
import { createProjectRecordsState, getDrawing, openDefects } from "@/demo/project-records";
import { DEMO_REFERENCE_DATE, demoTasks, getDemoTask } from "@/demo/tasks";

import type { DemoTask } from "@/types/demo-task.types";
import type { ProcurementDemoState } from "@/types/procurement.types";
import type { ProjectRecordsDemoState } from "@/types/project-records.types";

/* ========================================
   TASK READINESS (M8)
   Six checks per task, derived from the shared demo state:
   predecessors, materials, drawing, RFIs, equipment and quality.
   Stock is reserved for tasks in start-date order.
======================================== */

export type ReadinessCheckKey = "PREDECESSORS" | "MATERIALS" | "DRAWING" | "RFI" | "EQUIPMENT" | "QUALITY";

export type ReadinessCheck = { key: ReadinessCheckKey; label: string; state: CheckState; detail: string; responsible: string | null };

export type TaskReadiness = { task: DemoTask; status: ReadinessStatus; checks: ReadinessCheck[]; reason: ReadinessCheck | null };

export const readinessLabels: Record<ReadinessStatus, string> = { READY: "Ready", AT_RISK: "At risk", BLOCKED: "Blocked" };
export const readinessColors: Record<ReadinessStatus, string> = { READY: "text-success", AT_RISK: "text-warning", BLOCKED: "text-danger" };
export const checkColors: Record<CheckState, string> = { OK: "text-success", RISK: "text-warning", BLOCKED: "text-danger" };
export const checkLabels: Record<CheckState, string> = { OK: "OK", RISK: "At risk", BLOCKED: "Blocked" };

export function evaluateReadiness(procurement: ProcurementDemoState, records: ProjectRecordsDemoState, today: string): TaskReadiness[] {
  const free = new Map(stockRows(procurement).map((row) => [row.material.id, row.available]));
  const orders = openPurchaseOrders(procurement).flatMap((order) =>
    outstandingLines(order.lines, receiptsFor(procurement, order.code)).map((line) => ({
      code: order.code,
      expectedOn: order.expectedOn,
      materialId: line.materialId,
      outstanding: line.outstanding,
    }))
  );
  const active = [...demoTasks].filter((task) => task.status !== "COMPLETED").sort((a, b) => a.start.localeCompare(b.start) || a.code.localeCompare(b.code));

  return active.map((task) => {
    const requiredBy = maxDate(task.start, today);
    const checks: ReadinessCheck[] = [];

    // 1. Predecessors
    const unfinished = task.predecessors.map((code) => getDemoTask(code)).filter((item) => item && item.status !== "COMPLETED");
    checks.push({
      key: "PREDECESSORS",
      label: "Predecessors finished",
      state: unfinished.length ? "RISK" : "OK",
      detail: unfinished.length ? `${unfinished.map((item) => item!.code).join(", ")} not finished` : task.predecessors.length ? "All finished" : "No predecessors",
      responsible: unfinished[0]?.code ?? null,
    });

    // 2. Materials (reserve free stock in start order)
    const materialResults = task.materials.map((line) => {
      const available = free.get(line.materialId) ?? 0;
      const request = procurement.requests.find((item) => item.status === "APPROVED" && !item.poCode && item.lines.some((mrLine) => mrLine.materialId === line.materialId));
      const result = materialCheck({
        need: line.quantity,
        free: available,
        requiredBy,
        openOrders: orders.filter((order) => order.materialId === line.materialId),
        approvedRequestCode: request?.code ?? null,
      });

      free.set(line.materialId, Math.max(0, available - line.quantity));

      return { ...result, name: getDemoMaterial(line.materialId)?.name ?? line.materialId };
    });
    const worstMaterial = worstCheck(materialResults);
    checks.push({
      key: "MATERIALS",
      label: "Materials available",
      state: worstMaterial?.state ?? "OK",
      detail: worstMaterial ? `${worstMaterial.name}: ${worstMaterial.detail}` : task.materials.length ? "All in stock" : "No materials needed",
      responsible: worstMaterial?.reference ?? null,
    });

    // 3. Drawing
    const drawing = task.drawingCode ? getDrawing(records, task.drawingCode) : undefined;
    const drawingInfo = drawing ? drawingState(drawing.versions) : null;
    checks.push(
      !drawing || !drawingInfo
        ? { key: "DRAWING", label: "Drawing approved", state: "OK", detail: "No drawing needed", responsible: null }
        : !drawingInfo.approved
          ? { key: "DRAWING", label: "Drawing approved", state: "BLOCKED", detail: `${drawing.code} has no approved version${drawingInfo.changesRequested ? " (changes requested)" : ""}`, responsible: drawing.code }
          : drawingInfo.pending
            ? { key: "DRAWING", label: "Drawing approved", state: "RISK", detail: `${drawing.code} v${drawingInfo.pending.number} under review; v${drawingInfo.approved.number} is current`, responsible: drawing.code }
            : { key: "DRAWING", label: "Drawing approved", state: "OK", detail: `${drawing.code} v${drawingInfo.approved.number} approved`, responsible: null }
    );

    // 4. RFIs
    const openRfis = records.rfis.filter((rfi) => rfi.taskId === task.id && rfi.status === "RAISED");
    const blockingRfi = openRfis.find((rfi) => rfi.blocking);
    checks.push({
      key: "RFI",
      label: "No open blocking RFI",
      state: blockingRfi ? "BLOCKED" : openRfis.length ? "RISK" : "OK",
      detail: blockingRfi ? `${blockingRfi.code} (blocking) waiting for an answer` : openRfis.length ? `${openRfis[0].code} open` : "No open RFIs",
      responsible: (blockingRfi ?? openRfis[0])?.code ?? null,
    });

    // 5. Equipment
    const equipment = task.equipmentCodes.map((code) => {
      const item = procurement.equipment.find((candidate) => candidate.code === code);
      const allocation = item?.allocations.find((entry) => !entry.releasedOn);
      const state: CheckState =
        !item || item.status === "UNDER_REPAIR" ? "BLOCKED" : item.status === "IN_USE" && allocation?.taskName !== task.name ? "RISK" : "OK";

      return {
        state,
        code,
        detail: !item ? `${code} not in register` : item.status === "UNDER_REPAIR" ? `${code} under repair` : state === "RISK" ? `${code} in use on ${allocation?.taskName}` : `${code} ready`,
      };
    });
    const worstEquipment = worstCheck(equipment);
    checks.push({
      key: "EQUIPMENT",
      label: "Equipment available",
      state: worstEquipment?.state ?? "OK",
      detail: worstEquipment?.detail ?? (task.equipmentCodes.length ? `${task.equipmentCodes.join(", ")} ready` : "No equipment needed"),
      responsible: worstEquipment?.code ?? null,
    });

    // 6. Quality
    const defects = openDefects(records, task.id);
    const passed = records.inspections.some((inspection) => inspection.taskId === task.id && inspection.result === "PASS");
    const inspectionDue = task.inspectionType !== null && !passed && task.status === "NOT_STARTED";
    checks.push({
      key: "QUALITY",
      label: "No open defects / inspection",
      state: defects.length ? "BLOCKED" : inspectionDue ? "RISK" : "OK",
      detail: defects.length ? `${defects.length} open defect${defects.length > 1 ? "s" : ""} (${defects.map((item) => item.code).join(", ")})` : inspectionDue ? "Inspection due before start" : "No open defects",
      responsible: defects[0]?.code ?? null,
    });

    return { task, status: readinessStatus(checks), checks, reason: worstCheck(checks) };
  });
}

/* Inspections due: tasks needing an inspection, starting within 7 days
   (or in progress), with no PASS or with open defects. */
export function dueInspections(records: ProjectRecordsDemoState, today: string) {
  const reference = maxDate(today, DEMO_REFERENCE_DATE);
  const limit = new Date(Date.parse(reference) + 7 * 86_400_000).toISOString().slice(0, 10);

  return demoTasks.filter((task) => {
    if (!task.inspectionType || task.status === "COMPLETED" || task.start > limit) {
      return false;
    }

    const passed = records.inspections.some((inspection) => inspection.taskId === task.id && inspection.result === "PASS");

    return openDefects(records, task.id).length > 0 || !passed;
  });
}

/* Readiness shown next to live tasks (P5, S2, W1, P6), marked DEMO.
   A live task with the same name as a sample task uses that task's
   result; any other task gets a stable sample result from its id. */
let baseline: TaskReadiness[] | null = null;

export function sampleReadinessForLiveTask(taskId: string, taskName: string): { status: ReadinessStatus; reason: string } {
  baseline ??= evaluateReadiness(createProcurementState(), createProjectRecordsState(), DEMO_REFERENCE_DATE);

  const match = baseline.find((row) => row.task.name.toLowerCase() === taskName.trim().toLowerCase());

  if (match) {
    return { status: match.status, reason: match.reason?.detail ?? "All six checks pass" };
  }

  const hash = [...taskId].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) % 9973, 7);
  const sample = baseline[hash % baseline.length];

  return { status: sample.status, reason: sample.reason?.detail ?? "All six checks pass" };
}
