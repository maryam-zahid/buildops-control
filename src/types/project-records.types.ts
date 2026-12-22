import type { InspectionType } from "@/types/demo-task.types";

/* Data contracts for the project records that run on demo data:
   drawings (M7), inspections, defects and RFIs (M6), delay reports
   (M9), labour and other costs and client invoices (M5). Shapes
   follow the D1 entities so later Prisma services can return them. */

/* ---------- M7 Drawing, DrawingVersion ---------- */
export type DrawingDiscipline = "ARCHITECTURAL" | "STRUCTURAL" | "ELECTRICAL" | "PLUMBING";
export type ApprovalDecision = "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
export type DrawingVersionStatus = "UNDER_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" | "SUPERSEDED";

export type DrawingVersionItem = {
  number: number;
  fileName: string;
  uploadedOn: string;
  uploadedByName: string;
  note: string;
  pmDecision: ApprovalDecision;
  pmNote: string | null;
  pmDate: string | null;
  clientDecision: ApprovalDecision;
  clientNote: string | null;
  clientDate: string | null;
};

export type DrawingItem = {
  id: string;
  code: string;
  title: string;
  discipline: DrawingDiscipline;
  versions: DrawingVersionItem[];
};

/* ---------- M6 Inspection, Defect, RFI ---------- */
export type InspectionCheck = { key: string; label: string; ok: boolean; note: string };

export type InspectionItem = {
  id: string;
  code: string;
  taskId: string;
  type: InspectionType;
  date: string;
  inspectorName: string;
  checks: InspectionCheck[];
  result: "PASS" | "FAIL";
  photoCount: number;
  note: string | null;
};

export type DefectItem = {
  id: string;
  code: string;
  inspectionCode: string;
  taskId: string;
  description: string;
  raisedOn: string;
  status: "OPEN" | "RESOLVED";
  resolvedOn: string | null;
  resolvedBy: string | null;
};

export type RfiStatus = "RAISED" | "ANSWERED" | "CLOSED";
export type RfiParty = "Site Supervisor" | "Project Manager" | "Architect";

export type RfiItem = {
  id: string;
  code: string;
  subject: string;
  question: string;
  taskId: string | null;
  drawingCode: string | null;
  blocking: boolean;
  raisedByName: string;
  raisedByRole: RfiParty;
  raisedOn: string;
  assignedToRole: RfiParty;
  status: RfiStatus;
  answer: string | null;
  answeredOn: string | null;
  answeredByName: string | null;
  history: { date: string; text: string }[];
};

/* ---------- M9 DelayReport, DelayLink ---------- */
export type DelayStatus = "REPORTED" | "CONFIRMED" | "DISMISSED";
export type DelayLinkKind = "PURCHASE_ORDER" | "RFI" | "DRAWING" | "EQUIPMENT" | "DELAY" | "WEATHER" | "OTHER";
export type DelayParty = "SUPPLIER" | "ARCHITECT" | "CLIENT" | "CONTRACTOR" | "EXTERNAL";

export type DelayLinkItem = {
  id: string;
  kind: DelayLinkKind;
  reference: string;
  description: string;
  party: DelayParty;
  status: "SUGGESTED" | "CONFIRMED" | "REMOVED";
  addedBy: string;
};

export type DelayReportItem = {
  id: string;
  code: string;
  taskId: string | null;
  taskName: string;
  title: string;
  days: number;
  reportedOn: string;
  reportedByName: string;
  status: DelayStatus;
  decidedOn: string | null;
  decisionNote: string | null;
  links: DelayLinkItem[];
};

/* ---------- M5 CostEntry, ClientInvoice ---------- */
export type CostEntryType = "LABOUR" | "OTHER";

export type CostEntryItem = {
  id: string;
  code: string;
  boqItemCode: string;
  type: CostEntryType;
  amount: number;
  date: string;
  description: string;
  recordedByName: string;
};

export type ClientPaymentItem = { date: string; amount: number; method: string; reference: string };

export type ClientInvoiceItem = {
  id: string;
  code: string;
  milestone: string;
  amount: number;
  issuedOn: string;
  dueOn: string;
  payments: ClientPaymentItem[];
};

export type ProjectRecordsDemoState = {
  drawings: DrawingItem[];
  inspections: InspectionItem[];
  defects: DefectItem[];
  rfis: RfiItem[];
  delays: DelayReportItem[];
  costEntries: CostEntryItem[];
  clientInvoices: ClientInvoiceItem[];
  contractValue: number;
};
