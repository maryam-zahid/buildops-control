import { addDays } from "@/lib/dates";

import type { DemoTask } from "@/types/demo-task.types";

/* ========================================
   DEMO DATA: SAMPLE TASKS
   The material needs of tasks that start within 7 days of
   22 Dec 2026 (or are in progress) add up to demoSevenDayNeed,
   so readiness, shortages and the stock screens agree.
======================================== */

const supervisor = "Usman Tariq";

export const DEMO_REFERENCE_DATE = "2026-12-22";

export const demoTasks: readonly DemoTask[] = [
  { id: "t-21", code: "T-21", name: "Column casting – 2nd floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-16", end: "2026-12-20", critical: true, status: "COMPLETED", progress: 100, predecessors: [], materials: [], drawingCode: "S-03", inspectionType: "PRE_POUR", equipmentCodes: [] },
  { id: "t-22", code: "T-22", name: "Slab casting – 2nd floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-23", end: "2026-12-26", critical: true, status: "NOT_STARTED", progress: 0, predecessors: ["T-21"], materials: [{ materialId: "cement", quantity: 420 }, { materialId: "steel-12", quantity: 3600 }], drawingCode: "S-03", inspectionType: "PRE_POUR", equipmentCodes: ["CM-01", "VB-03"] },
  { id: "t-25", code: "T-25", name: "Staircase shuttering – 2nd floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-24", end: "2026-12-27", critical: false, status: "NOT_STARTED", progress: 0, predecessors: ["T-21"], materials: [], drawingCode: "S-03", inspectionType: null, equipmentCodes: ["BH-01"] },
  { id: "t-26", code: "T-26", name: "Electrical conduits – 2nd floor slab", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-23", end: "2026-12-24", critical: false, status: "NOT_STARTED", progress: 0, predecessors: ["T-21"], materials: [], drawingCode: "E-02", inspectionType: null, equipmentCodes: [] },
  { id: "t-23", code: "T-23", name: "Column casting – 3rd floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-28", end: "2027-01-02", critical: true, status: "NOT_STARTED", progress: 0, predecessors: ["T-22"], materials: [{ materialId: "steel-16", quantity: 900 }, { materialId: "crush", quantity: 1200 }], drawingCode: "S-04", inspectionType: "PRE_POUR", equipmentCodes: ["TH-01"] },
  { id: "t-24", code: "T-24", name: "Slab casting – 3rd floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2027-01-04", end: "2027-01-08", critical: true, status: "NOT_STARTED", progress: 0, predecessors: ["T-23"], materials: [{ materialId: "steel-12", quantity: 3000 }], drawingCode: "S-05", inspectionType: "PRE_POUR", equipmentCodes: ["CM-01", "VB-03"] },
  { id: "t-31", code: "T-31", name: "Brick masonry – 1st floor", phase: "Grey Structure", zone: "Block B", supervisorName: supervisor, start: "2026-12-15", end: "2026-12-30", critical: false, status: "IN_PROGRESS", progress: 45, predecessors: [], materials: [{ materialId: "bricks", quantity: 12000 }, { materialId: "sand", quantity: 600 }], drawingCode: "A-02", inspectionType: "MASONRY", equipmentCodes: ["SC-A"] },
  { id: "t-32", code: "T-32", name: "Plaster – 1st floor", phase: "Finishing", zone: "Block B", supervisorName: supervisor, start: "2027-01-02", end: "2027-01-12", critical: false, status: "NOT_STARTED", progress: 0, predecessors: ["T-31"], materials: [{ materialId: "cement", quantity: 180 }, { materialId: "sand", quantity: 500 }], drawingCode: "A-02", inspectionType: "PLASTER", equipmentCodes: [] },
  { id: "t-41", code: "T-41", name: "Roof waterproofing", phase: "Finishing", zone: "Roof", supervisorName: supervisor, start: "2027-01-10", end: "2027-01-14", critical: false, status: "NOT_STARTED", progress: 0, predecessors: [], materials: [{ materialId: "bitumen", quantity: 600 }], drawingCode: "A-05", inspectionType: "WATERPROOFING", equipmentCodes: [] },
];

export function getDemoTask(idOrCode: string) {
  return demoTasks.find((task) => task.id === idOrCode || task.code === idOrCode || task.name === idOrCode);
}

export function demoTaskOptions(includeCompleted = false) {
  return demoTasks
    .filter((task) => includeCompleted || task.status !== "COMPLETED")
    .map((task) => ({ value: task.id, label: `${task.code} ${task.name}` }));
}

/* Material needed by tasks in progress or starting within the next 7 days. */
export function sevenDayNeedFromTasks(reference = DEMO_REFERENCE_DATE) {
  const limit = addDays(reference, 7);
  const need: Record<string, number> = {};

  for (const task of demoTasks) {
    if (task.status === "COMPLETED" || task.start > limit) {
      continue;
    }

    for (const line of task.materials) {
      need[line.materialId] = (need[line.materialId] ?? 0) + line.quantity;
    }
  }

  return need;
}
