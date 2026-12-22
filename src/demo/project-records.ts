import { drawingState, inspectionResult } from "@/lib/project-rules";
import { nextCode } from "@/lib/purchasing";

import type { InspectionType } from "@/types/demo-task.types";
import type {
  ApprovalDecision,
  ClientInvoiceItem,
  CostEntryItem,
  DefectItem,
  DelayLinkItem,
  DelayReportItem,
  DelayStatus,
  DrawingDiscipline,
  DrawingItem,
  DrawingVersionItem,
  InspectionCheck,
  InspectionItem,
  ProjectRecordsDemoState,
  RfiItem,
  RfiStatus,
} from "@/types/project-records.types";

/* ========================================
   DEMO DATA: DRAWINGS, QUALITY, RFIs, DELAYS, COSTS, CLIENT BILLING
   One project's records, kept in the shared demo state. Codes match
   the rest of the demo (RFI-012 → BCR-004, PO-0014 → DR-0003,
   CM-02 breakdown, tasks T-21 … T-41).
======================================== */

export const disciplineLabels: Record<DrawingDiscipline, string> = {
  ARCHITECTURAL: "Architectural",
  STRUCTURAL: "Structural",
  ELECTRICAL: "Electrical",
  PLUMBING: "Plumbing",
};

export const versionStatusLabels = {
  UNDER_REVIEW: "Under review",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
  SUPERSEDED: "Superseded",
} as const;

export const versionStatusColors = {
  UNDER_REVIEW: "text-warning",
  APPROVED: "text-success",
  CHANGES_REQUESTED: "text-danger",
  SUPERSEDED: "text-muted",
} as const;

export const decisionLabels: Record<ApprovalDecision, string> = {
  PENDING: "Pending",
  APPROVED: "Approved",
  CHANGES_REQUESTED: "Changes requested",
};

export const inspectionTypeLabels: Record<InspectionType, string> = {
  PRE_POUR: "Pre-pour concrete",
  MASONRY: "Brick masonry",
  PLASTER: "Plaster",
  WATERPROOFING: "Waterproofing",
};

/* Fixed checklist per inspection type. */
export const inspectionChecklists: Record<InspectionType, { key: string; label: string }[]> = {
  PRE_POUR: [
    { key: "formwork", label: "Formwork level, tight and propped" },
    { key: "steel", label: "Reinforcement size and spacing as per drawing" },
    { key: "cover", label: "Cover blocks placed" },
    { key: "sleeves", label: "Conduits and sleeves fixed" },
    { key: "clean", label: "Area cleaned and wetted" },
  ],
  MASONRY: [
    { key: "soak", label: "Bricks soaked before use" },
    { key: "mortar", label: "Mortar ratio 1:5 maintained" },
    { key: "joints", label: "Bed joints not thicker than 10 mm" },
    { key: "plumb", label: "Wall in plumb and line" },
    { key: "curing", label: "Curing arranged" },
  ],
  PLASTER: [
    { key: "hack", label: "Surface hacked and cleaned" },
    { key: "thickness", label: "Thickness 1/2 inch" },
    { key: "level", label: "Level and plumb" },
    { key: "hollow", label: "No cracks or hollow sound" },
    { key: "curing", label: "Curing arranged" },
  ],
  WATERPROOFING: [
    { key: "dry", label: "Surface dry and clean" },
    { key: "primer", label: "Primer applied" },
    { key: "overlap", label: "Membrane overlaps at least 100 mm" },
    { key: "upstand", label: "Upstands at parapet" },
    { key: "flood", label: "24-hour flood test passed" },
  ],
};

export const rfiStatusLabels: Record<RfiStatus, string> = { RAISED: "Raised", ANSWERED: "Answered", CLOSED: "Closed" };
export const rfiStatusColors: Record<RfiStatus, string> = { RAISED: "text-warning", ANSWERED: "text-info", CLOSED: "text-success" };

export const delayStatusLabels: Record<DelayStatus, string> = { REPORTED: "Reported", CONFIRMED: "Confirmed", DISMISSED: "Dismissed" };
export const delayStatusColors: Record<DelayStatus, string> = { REPORTED: "text-warning", CONFIRMED: "text-danger", DISMISSED: "text-muted" };

export const delayPartyLabels: Record<DelayLinkItem["party"], string> = {
  SUPPLIER: "Supplier",
  ARCHITECT: "Architect",
  CLIENT: "Client",
  CONTRACTOR: "Contractor",
  EXTERNAL: "External (weather etc.)",
};

export const delayLinkKindLabels: Record<DelayLinkItem["kind"], string> = {
  PURCHASE_ORDER: "Purchase order",
  RFI: "RFI",
  DRAWING: "Drawing",
  EQUIPMENT: "Equipment",
  DELAY: "Earlier delay",
  WEATHER: "Weather",
  OTHER: "Other",
};

const architect = "Sana Rafiq";
const pm = "Bilal Ahmed";
const supervisor = "Usman Tariq";

/* ---------- Fixtures ---------- */

function version(
  number: number,
  uploadedOn: string,
  note: string,
  pm: [ApprovalDecision, string | null, string | null],
  client: [ApprovalDecision, string | null, string | null],
  fileName: string
): DrawingVersionItem {
  return {
    number,
    fileName,
    uploadedOn,
    uploadedByName: architect,
    note,
    pmDecision: pm[0],
    pmDate: pm[1],
    pmNote: pm[2],
    clientDecision: client[0],
    clientDate: client[1],
    clientNote: client[2],
  };
}

function initialDrawings(): DrawingItem[] {
  return [
    { id: "dr-a01", code: "A-01", title: "Ground floor plan", discipline: "ARCHITECTURAL", versions: [version(1, "2026-11-03", "Issued for construction", ["APPROVED", "2026-11-04", null], ["APPROVED", "2026-11-05", null], "A-01_Ground_Floor_v1.pdf")] },
    {
      id: "dr-a02", code: "A-02", title: "First floor plan and masonry layout", discipline: "ARCHITECTURAL",
      versions: [
        version(1, "2026-11-06", "Issued for construction", ["APPROVED", "2026-11-07", null], ["APPROVED", "2026-11-08", null], "A-02_First_Floor_v1.pdf"),
        version(2, "2026-11-30", "Kitchen wall moved 300 mm towards the lobby", ["APPROVED", "2026-12-01", null], ["APPROVED", "2026-12-02", "Agreed with the revised kitchen."], "A-02_First_Floor_v2.pdf"),
      ],
    },
    { id: "dr-a05", code: "A-05", title: "Roof waterproofing details", discipline: "ARCHITECTURAL", versions: [version(1, "2026-12-14", "Hot bitumen with two coats", ["APPROVED", "2026-12-15", null], ["CHANGES_REQUESTED", "2026-12-17", "Use a membrane system instead of hot bitumen; please send a revised detail."], "A-05_Roof_WP_v1.pdf")] },
    {
      id: "dr-s03", code: "S-03", title: "2nd floor slab and beams", discipline: "STRUCTURAL",
      versions: [
        version(1, "2026-11-18", "Issued for construction", ["APPROVED", "2026-11-19", null], ["APPROVED", "2026-11-20", null], "S-03_Slab_L2_v1.pdf"),
        version(2, "2026-12-03", "Sunken slab levels at toilets", ["APPROVED", "2026-12-04", null], ["APPROVED", "2026-12-05", null], "S-03_Slab_L2_v2.pdf"),
        version(3, "2026-12-20", "4 extra 16 mm top bars over beam B-14 (RFI-012)", ["APPROVED", "2026-12-20", null], ["APPROVED", "2026-12-21", null], "S-03_Slab_L2_v3.pdf"),
      ],
    },
    {
      id: "dr-s04", code: "S-04", title: "3rd floor columns", discipline: "STRUCTURAL",
      versions: [
        version(1, "2026-11-28", "Issued for construction", ["APPROVED", "2026-11-30", null], ["APPROVED", "2026-12-01", null], "S-04_Columns_L3_v1.pdf"),
        version(2, "2026-12-20", "Lift core column sizes revised", ["PENDING", null, null], ["PENDING", null, null], "S-04_Columns_L3_v2.pdf"),
      ],
    },
    { id: "dr-s05", code: "S-05", title: "3rd floor slab", discipline: "STRUCTURAL", versions: [version(1, "2026-12-08", "Issued for construction", ["APPROVED", "2026-12-09", null], ["APPROVED", "2026-12-10", null], "S-05_Slab_L3_v1.pdf")] },
    { id: "dr-e02", code: "E-02", title: "2nd floor slab conduits", discipline: "ELECTRICAL", versions: [version(1, "2026-12-10", "Conduit layout for slab casting", ["APPROVED", "2026-12-11", null], ["APPROVED", "2026-12-12", null], "E-02_Conduits_L2_v1.pdf")] },
    { id: "dr-p01", code: "P-01", title: "Plumbing risers", discipline: "PLUMBING", versions: [version(1, "2026-12-18", "Riser positions and shaft sizes", ["APPROVED", "2026-12-19", null], ["PENDING", null, null], "P-01_Risers_v1.pdf")] },
  ];
}

const checks = (type: InspectionType, failed: Record<string, string> = {}): InspectionCheck[] =>
  inspectionChecklists[type].map((item) => ({ ...item, ok: !(item.key in failed), note: failed[item.key] ?? "" }));

function initialInspections(): InspectionItem[] {
  const ins = (code: string, taskId: string, type: InspectionType, date: string, failed: Record<string, string> = {}, note: string | null = null): InspectionItem => {
    const list = checks(type, failed);
    return { id: code.toLowerCase(), code, taskId, type, date, inspectorName: supervisor, checks: list, result: inspectionResult(list), photoCount: 2, note };
  };

  return [
    ins("INS-0013", "t-31", "MASONRY", "2026-12-21", { joints: "Bed joints 14–16 mm on east wall, grid C–D", plumb: "Wall out of plumb by 12 mm at grid 4" }),
    ins("INS-0012", "t-21", "PRE_POUR", "2026-12-19", {}, "Cleared for casting."),
    ins("INS-0011", "t-31", "MASONRY", "2026-12-14", {}, "Re-inspection after DEF-0005; joints corrected."),
    ins("INS-0010", "t-31", "MASONRY", "2026-12-12", { mortar: "Mortar mixed by eye; ratio not controlled" }),
  ];
}

function initialDefects(): DefectItem[] {
  return [
    { id: "def-8", code: "DEF-0008", inspectionCode: "INS-0013", taskId: "t-31", description: "Wall out of plumb by 12 mm at grid 4", raisedOn: "2026-12-21", status: "OPEN", resolvedOn: null, resolvedBy: null },
    { id: "def-7", code: "DEF-0007", inspectionCode: "INS-0013", taskId: "t-31", description: "Bed joints 14–16 mm on east wall, grid C–D", raisedOn: "2026-12-21", status: "OPEN", resolvedOn: null, resolvedBy: null },
    { id: "def-5", code: "DEF-0005", inspectionCode: "INS-0010", taskId: "t-31", description: "Mortar mixed by eye; ratio not controlled", raisedOn: "2026-12-12", status: "RESOLVED", resolvedOn: "2026-12-14", resolvedBy: "INS-0011" },
  ];
}

function initialRfis(): RfiItem[] {
  return [
    {
      id: "rfi-14", code: "RFI-014", subject: "Membrane under toilet sunken slabs", question: "S-03 v2 shows sunken slabs at toilets but no waterproofing layer. Which membrane and how many coats should be applied before filling?",
      taskId: "t-22", drawingCode: "S-03", blocking: false, raisedByName: supervisor, raisedByRole: "Site Supervisor", raisedOn: "2026-12-20", assignedToRole: "Architect",
      status: "RAISED", answer: null, answeredOn: null, answeredByName: null, history: [{ date: "2026-12-20", text: `Raised by ${supervisor}` }],
    },
    {
      id: "rfi-13", code: "RFI-013", subject: "Column C7 size: S-04 and A-02 differ", question: "S-04 v1 shows column C7 as 300×450 but A-02 v2 shows 300×600 at the same grid. Which size governs? Shuttering for the 3rd floor cannot be cut until this is answered.",
      taskId: "t-23", drawingCode: "S-04", blocking: true, raisedByName: supervisor, raisedByRole: "Site Supervisor", raisedOn: "2026-12-16", assignedToRole: "Architect",
      status: "RAISED", answer: null, answeredOn: null, answeredByName: null, history: [{ date: "2026-12-16", text: `Raised by ${supervisor} (blocking)` }],
    },
    {
      id: "rfi-12", code: "RFI-012", subject: "Top reinforcement over beam B-14", question: "Beam B-14 carries the water tank load shown on A-01, but S-03 v2 shows only nominal top bars. Please confirm the top reinforcement.",
      taskId: "t-22", drawingCode: "S-03", blocking: true, raisedByName: supervisor, raisedByRole: "Site Supervisor", raisedOn: "2026-12-17", assignedToRole: "Architect",
      status: "CLOSED", answer: "Add 4 extra 16 mm top bars over B-14, 1.5 m each side of the support. S-03 v3 issued.", answeredOn: "2026-12-19", answeredByName: architect,
      history: [
        { date: "2026-12-20", text: `Closed by ${supervisor}` },
        { date: "2026-12-19", text: `Answered by ${architect}` },
        { date: "2026-12-17", text: `Raised by ${supervisor} (blocking)` },
      ],
    },
    {
      id: "rfi-11", code: "RFI-011", subject: "End of 9-inch wall on grid 6", question: "A-02 v2 does not show whether the 9-inch wall stops at grid 5 or continues to grid 6 on the east side.",
      taskId: "t-31", drawingCode: "A-02", blocking: false, raisedByName: pm, raisedByRole: "Project Manager", raisedOn: "2026-12-10", assignedToRole: "Architect",
      status: "ANSWERED", answer: "The 9-inch wall continues to grid 6; a 4.5-inch wall closes the shaft.", answeredOn: "2026-12-12", answeredByName: architect,
      history: [
        { date: "2026-12-12", text: `Answered by ${architect}` },
        { date: "2026-12-10", text: `Raised by ${pm}` },
      ],
    },
  ];
}

function initialDelays(): DelayReportItem[] {
  return [
    {
      id: "dr-3", code: "DR-0003", taskId: "t-22", taskName: "Slab casting – 2nd floor", title: "Slab casting moved from 23 Dec to 26 Dec", days: 3, reportedOn: "2026-12-22", reportedByName: supervisor,
      status: "REPORTED", decidedOn: null, decisionNote: null,
      links: [
        { id: "l-31", kind: "PURCHASE_ORDER", reference: "PO-0014", description: "500 bags of cement expected 20 Dec, not delivered", party: "SUPPLIER", status: "SUGGESTED", addedBy: "System" },
        { id: "l-32", kind: "EQUIPMENT", reference: "CM-02", description: "Concrete mixer CM-02 under repair since 20 Dec", party: "CONTRACTOR", status: "SUGGESTED", addedBy: "System" },
      ],
    },
    {
      id: "dr-2", code: "DR-0002", taskId: "t-23", taskName: "Column casting – 3rd floor", title: "Column shuttering cannot start without the C7 size", days: 4, reportedOn: "2026-12-18", reportedByName: supervisor,
      status: "REPORTED", decidedOn: null, decisionNote: null,
      links: [
        { id: "l-21", kind: "RFI", reference: "RFI-013", description: "Blocking RFI open since 16 Dec", party: "ARCHITECT", status: "SUGGESTED", addedBy: "System" },
        { id: "l-22", kind: "DELAY", reference: "DR-0003", description: "Predecessor T-22 delayed by 3 days", party: "CONTRACTOR", status: "SUGGESTED", addedBy: "System" },
      ],
    },
    {
      id: "dr-1", code: "DR-0001", taskId: null, taskName: "Excavation – basement", title: "Rain water in the pit; 2 days lost", days: 2, reportedOn: "2026-12-12", reportedByName: supervisor,
      status: "CONFIRMED", decidedOn: "2026-12-14", decisionNote: "Confirmed with the weather record.",
      links: [
        { id: "l-11", kind: "WEATHER", reference: "Rain 11–12 Dec", description: "Heavy rain flooded the excavation", party: "EXTERNAL", status: "CONFIRMED", addedBy: pm },
        { id: "l-12", kind: "EQUIPMENT", reference: "DW-01", description: "Dewatering pump arrived late", party: "CONTRACTOR", status: "REMOVED", addedBy: "System" },
      ],
    },
  ];
}

function initialCostEntries(): CostEntryItem[] {
  const ce = (code: string, boqItemCode: string, type: CostEntryItem["type"], amount: number, date: string, description: string): CostEntryItem => ({
    id: code.toLowerCase(), code, boqItemCode, type, amount, date, description, recordedByName: pm,
  });

  return [
    ce("CE-0006", "BW-01", "LABOUR", 412000, "2026-12-20", "Mason and helpers, weeks 50–51"),
    ce("CE-0005", "RCC-01", "LABOUR", 360000, "2026-12-16", "Column casting gang, 2nd floor"),
    ce("CE-0004", "EX-01", "OTHER", 52500, "2026-12-14", "Dewatering pump fuel and operator"),
    ce("CE-0003", "FD-02", "LABOUR", 1560000, "2026-12-05", "Raft steel fixing and pouring gang"),
    ce("CE-0002", "EX-01", "OTHER", 420000, "2026-11-30", "Excavator hire, 6 days"),
    ce("CE-0001", "EX-01", "LABOUR", 1850000, "2026-11-30", "Excavation labour contract"),
  ];
}

function initialClientInvoices(): ClientInvoiceItem[] {
  return [
    { id: "ci-4", code: "CI-0004", milestone: "1st floor structure complete (12.5%)", amount: 6000000, issuedOn: "2026-12-20", dueOn: "2026-12-30", payments: [] },
    { id: "ci-3", code: "CI-0003", milestone: "Ground floor structure complete (12.5%)", amount: 6000000, issuedOn: "2026-12-05", dueOn: "2026-12-15", payments: [{ date: "2026-12-14", amount: 3000000, method: "Bank transfer", reference: "MCB-REF-55102" }] },
    { id: "ci-2", code: "CI-0002", milestone: "Excavation and foundation complete (15%)", amount: 7200000, issuedOn: "2026-11-28", dueOn: "2026-12-08", payments: [{ date: "2026-12-05", amount: 7200000, method: "Cheque", reference: "Cheque 118204" }] },
    { id: "ci-1", code: "CI-0001", milestone: "Mobilisation advance (10%)", amount: 4800000, issuedOn: "2026-11-01", dueOn: "2026-11-10", payments: [{ date: "2026-11-08", amount: 4800000, method: "Bank transfer", reference: "MCB-REF-51007" }] },
  ];
}

/* Demo contract value used only for milestone billing (not the BOQ). */
export const DEMO_CONTRACT_VALUE = 48_000_000;

export function createProjectRecordsState(): ProjectRecordsDemoState {
  return {
    drawings: initialDrawings(),
    inspections: initialInspections(),
    defects: initialDefects(),
    rfis: initialRfis(),
    delays: initialDelays(),
    costEntries: initialCostEntries(),
    clientInvoices: initialClientInvoices(),
    contractValue: DEMO_CONTRACT_VALUE,
  };
}

/* ---------- Selectors ---------- */

export function getDrawing(state: ProjectRecordsDemoState, idOrCode: string) {
  return state.drawings.find((drawing) => drawing.id === idOrCode || drawing.code === idOrCode);
}

export function drawingSummary(drawing: DrawingItem) {
  return { drawing, ...drawingState(drawing.versions) };
}

export function openDefects(state: ProjectRecordsDemoState, taskId?: string) {
  return state.defects.filter((defect) => defect.status === "OPEN" && (!taskId || defect.taskId === taskId));
}

export function clientPaid(invoice: ClientInvoiceItem) {
  return invoice.payments.reduce((sum, payment) => sum + payment.amount, 0);
}

/* ---------- Transitions (demo only) ---------- */

const mapDrawing = (state: ProjectRecordsDemoState, id: string, change: (drawing: DrawingItem) => DrawingItem): ProjectRecordsDemoState => ({
  ...state,
  drawings: state.drawings.map((drawing) => (drawing.id === id ? change(drawing) : drawing)),
});

export function addDrawing(state: ProjectRecordsDemoState, drawing: Omit<DrawingItem, "id">): ProjectRecordsDemoState {
  return { ...state, drawings: [...state.drawings, { ...drawing, id: `dr-new-${drawing.code}` }] };
}

export function uploadVersion(state: ProjectRecordsDemoState, drawingId: string, input: { fileName: string; note: string; date: string; byName: string }) {
  return mapDrawing(state, drawingId, (drawing) => ({
    ...drawing,
    versions: [
      ...drawing.versions,
      version(Math.max(0, ...drawing.versions.map((item) => item.number)) + 1, input.date, input.note, ["PENDING", null, null], ["PENDING", null, null], input.fileName),
    ].map((item, index, list) => (index === list.length - 1 ? { ...item, uploadedByName: input.byName } : item)),
  }));
}

export function decideVersion(
  state: ProjectRecordsDemoState,
  drawingId: string,
  number: number,
  party: "PM" | "CLIENT",
  decision: "APPROVED" | "CHANGES_REQUESTED",
  note: string,
  date: string
) {
  return mapDrawing(state, drawingId, (drawing) => ({
    ...drawing,
    versions: drawing.versions.map((item) =>
      item.number !== number
        ? item
        : party === "PM"
          ? { ...item, pmDecision: decision, pmNote: note || null, pmDate: date }
          : { ...item, clientDecision: decision, clientNote: note || null, clientDate: date }
    ),
  }));
}

/* A failed inspection raises one defect per Not OK item; a passed
   inspection resolves that task's open defects. */
export function recordInspection(
  state: ProjectRecordsDemoState,
  input: Omit<InspectionItem, "id" | "code" | "result">
): { state: ProjectRecordsDemoState; code: string; raised: string[]; resolved: string[] } {
  const code = nextCode("INS", state.inspections.map((item) => item.code));
  const result = inspectionResult(input.checks);
  const inspection: InspectionItem = { ...input, id: code.toLowerCase(), code, result };
  let defectCodes = state.defects.map((item) => item.code);
  const raised: DefectItem[] = [];

  if (result === "FAIL") {
    for (const check of input.checks.filter((item) => !item.ok)) {
      const defectCode = nextCode("DEF", defectCodes);
      defectCodes = [...defectCodes, defectCode];
      raised.push({ id: defectCode.toLowerCase(), code: defectCode, inspectionCode: code, taskId: input.taskId, description: check.note.trim() || check.label, raisedOn: input.date, status: "OPEN", resolvedOn: null, resolvedBy: null });
    }
  }

  const resolved = result === "PASS" ? openDefects(state, input.taskId).map((defect) => defect.code) : [];

  return {
    code,
    raised: raised.map((defect) => defect.code),
    resolved,
    state: {
      ...state,
      inspections: [inspection, ...state.inspections],
      defects: [
        ...raised,
        ...state.defects.map((defect) => (resolved.includes(defect.code) ? { ...defect, status: "RESOLVED" as const, resolvedOn: input.date, resolvedBy: code } : defect)),
      ],
    },
  };
}

export function raiseRfi(state: ProjectRecordsDemoState, input: Omit<RfiItem, "id" | "code" | "status" | "answer" | "answeredOn" | "answeredByName" | "history">) {
  const code = nextCode("RFI", state.rfis.map((item) => item.code), 3);
  const rfi: RfiItem = {
    ...input,
    id: code.toLowerCase(),
    code,
    status: "RAISED",
    answer: null,
    answeredOn: null,
    answeredByName: null,
    history: [{ date: input.raisedOn, text: `Raised by ${input.raisedByName}${input.blocking ? " (blocking)" : ""}` }],
  };

  return { code, state: { ...state, rfis: [rfi, ...state.rfis] } };
}

export function updateRfi(
  state: ProjectRecordsDemoState,
  code: string,
  action: "ANSWER" | "CLOSE" | "FOLLOW_UP",
  text: string,
  byName: string,
  date: string
): ProjectRecordsDemoState {
  return {
    ...state,
    rfis: state.rfis.map((rfi) => {
      if (rfi.code !== code) {
        return rfi;
      }

      if (action === "ANSWER") {
        return { ...rfi, status: "ANSWERED", answer: text, answeredOn: date, answeredByName: byName, history: [{ date, text: `Answered by ${byName}` }, ...rfi.history] };
      }

      if (action === "CLOSE") {
        return { ...rfi, status: "CLOSED", history: [{ date, text: `Closed by ${byName}` }, ...rfi.history] };
      }

      return { ...rfi, status: "RAISED", question: `${rfi.question}\n\nFollow-up (${date}): ${text}`, history: [{ date, text: `Follow-up by ${byName}: ${text}` }, ...rfi.history] };
    }),
  };
}

export function updateDelay(state: ProjectRecordsDemoState, code: string, change: (delay: DelayReportItem) => DelayReportItem): ProjectRecordsDemoState {
  return { ...state, delays: state.delays.map((delay) => (delay.code === code ? change(delay) : delay)) };
}

export function addCostEntry(state: ProjectRecordsDemoState, entry: Omit<CostEntryItem, "id" | "code">) {
  const code = nextCode("CE", state.costEntries.map((item) => item.code));

  return { code, state: { ...state, costEntries: [{ ...entry, id: code.toLowerCase(), code }, ...state.costEntries] } };
}

export function addClientInvoice(state: ProjectRecordsDemoState, invoice: Omit<ClientInvoiceItem, "id" | "code" | "payments">) {
  const code = nextCode("CI", state.clientInvoices.map((item) => item.code));

  return { code, state: { ...state, clientInvoices: [{ ...invoice, id: code.toLowerCase(), code, payments: [] }, ...state.clientInvoices] } };
}

export function recordClientPayment(state: ProjectRecordsDemoState, code: string, payment: ClientInvoiceItem["payments"][number]): ProjectRecordsDemoState {
  return {
    ...state,
    clientInvoices: state.clientInvoices.map((invoice) => (invoice.code === code ? { ...invoice, payments: [...invoice.payments, payment] } : invoice)),
  };
}
