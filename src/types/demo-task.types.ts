/* Sample construction tasks used by the demo modules (readiness,
   inspections, RFIs, drawings, equipment and delays). Live task
   screens keep using the real Task records. */

export type InspectionType = "PRE_POUR" | "MASONRY" | "PLASTER" | "WATERPROOFING";

export type DemoTask = {
  id: string;
  code: string;
  name: string;
  phase: string;
  zone: string;
  supervisorName: string;
  start: string;
  end: string;
  critical: boolean;
  status: "COMPLETED" | "IN_PROGRESS" | "NOT_STARTED";
  progress: number;
  predecessors: string[];
  materials: { materialId: string; quantity: number }[];
  drawingCode: string | null;
  inspectionType: InspectionType | null;
  equipmentCodes: string[];
};
