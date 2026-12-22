/* ========================================
   RULES FOR DRAWINGS, QUALITY, READINESS, DELAYS AND BILLING
   Pure functions with no framework imports (node:test friendly).
======================================== */

export type Decision = "PENDING" | "APPROVED" | "CHANGES_REQUESTED";
export type VersionLike = { number: number; pmDecision: Decision; clientDecision: Decision };

const day = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

/* ---------- Drawings (M7): a version needs both PM and Client approval ---------- */

export function versionStatus(version: VersionLike): "UNDER_REVIEW" | "APPROVED" | "CHANGES_REQUESTED" {
  if (version.pmDecision === "CHANGES_REQUESTED" || version.clientDecision === "CHANGES_REQUESTED") {
    return "CHANGES_REQUESTED";
  }

  return version.pmDecision === "APPROVED" && version.clientDecision === "APPROVED" ? "APPROVED" : "UNDER_REVIEW";
}

export function drawingState<V extends VersionLike>(versions: readonly V[]) {
  const sorted = [...versions].sort((a, b) => b.number - a.number);
  const latest = sorted[0] ?? null;
  const approved = sorted.find((version) => versionStatus(version) === "APPROVED") ?? null;
  const pending = latest && versionStatus(latest) === "UNDER_REVIEW" ? latest : null;
  const changesRequested = latest && versionStatus(latest) === "CHANGES_REQUESTED" ? latest : null;

  return {
    latest,
    approved,
    pending,
    changesRequested,
    // A new version can be uploaded unless one is still under review.
    canUpload: !pending,
  };
}

/* Full display status of one version, including Superseded. */
export function displayVersionStatus<V extends VersionLike>(version: V, versions: readonly V[]) {
  const own = versionStatus(version);
  const current = drawingState(versions).approved;

  return own === "APPROVED" && current && current.number > version.number ? "SUPERSEDED" : own;
}

/* ---------- Inspections (M6) ---------- */

export function inspectionResult(checks: readonly { ok: boolean }[]): "PASS" | "FAIL" {
  return checks.length > 0 && checks.every((check) => check.ok) ? "PASS" : "FAIL";
}

export function validateInspection(input: {
  taskId: string;
  type: string;
  date: string;
  today: string;
  checks: readonly { ok: boolean | null; note: string }[];
}) {
  const errors: Record<string, string> = {};

  if (!input.taskId) {
    errors.taskId = "Choose the task.";
  }

  if (!input.type) {
    errors.type = "Choose the inspection type.";
  }

  if (!input.date) {
    errors.date = "Enter the inspection date.";
  } else if (input.date > input.today) {
    errors.date = "An inspection cannot be dated in the future.";
  }

  input.checks.forEach((check, index) => {
    if (check.ok === null) {
      errors[`check-${index}`] = "Mark this item OK or Not OK.";
    } else if (!check.ok && check.note.trim().length < 5) {
      errors[`check-${index}`] = "Describe the defect (at least 5 characters).";
    }
  });

  return errors;
}

/* ---------- RFIs (M6): RAISED → ANSWERED → CLOSED, follow-up reopens ---------- */

export type RfiState = "RAISED" | "ANSWERED" | "CLOSED";

export function canRfi(status: RfiState, action: "ANSWER" | "CLOSE" | "FOLLOW_UP", isAssignee: boolean, isRequester: boolean) {
  if (action === "ANSWER") {
    return status === "RAISED" && isAssignee;
  }

  return status === "ANSWERED" && isRequester;
}

export function validateRfi(input: { subject: string; question: string; assignedTo: string }) {
  const errors: Record<string, string> = {};

  if (input.subject.trim().length < 5) {
    errors.subject = "Enter a short subject (at least 5 characters).";
  }

  if (input.question.trim().length < 15) {
    errors.question = "Describe the question in detail (at least 15 characters).";
  }

  if (!input.assignedTo) {
    errors.assignedTo = "Choose who should answer.";
  }

  return errors;
}

/* ---------- Readiness (M8): six checks, worst result wins ---------- */

export type CheckState = "OK" | "RISK" | "BLOCKED";
export type ReadinessStatus = "READY" | "AT_RISK" | "BLOCKED";

export function readinessStatus(checks: readonly { state: CheckState }[]): ReadinessStatus {
  if (checks.some((check) => check.state === "BLOCKED")) {
    return "BLOCKED";
  }

  return checks.some((check) => check.state === "RISK") ? "AT_RISK" : "READY";
}

export function worstCheck<T extends { state: CheckState }>(checks: readonly T[]) {
  return checks.find((check) => check.state === "BLOCKED") ?? checks.find((check) => check.state === "RISK") ?? null;
}

/* Material check for one need, given what is still free in stock
   and the open supply (open PO lines, approved requests without PO). */
export function materialCheck(input: {
  need: number;
  free: number;
  requiredBy: string;
  openOrders: readonly { code: string; expectedOn: string; outstanding: number }[];
  approvedRequestCode: string | null;
}): { state: CheckState; detail: string; reference: string | null } {
  if (input.free >= input.need) {
    return { state: "OK", detail: "In stock", reference: null };
  }

  const inTime = input.openOrders.find((order) => order.outstanding > 0 && order.expectedOn <= input.requiredBy);

  if (inTime) {
    return { state: "RISK", detail: `Short ${input.need - input.free}; ${inTime.code} due ${day(inTime.expectedOn)}`, reference: inTime.code };
  }

  if (input.approvedRequestCode) {
    return { state: "RISK", detail: `Short ${input.need - input.free}; ${input.approvedRequestCode} approved, PO not issued`, reference: input.approvedRequestCode };
  }

  const late = input.openOrders.find((order) => order.outstanding > 0);

  if (late) {
    return { state: "BLOCKED", detail: `Short ${input.need - input.free}; ${late.code} due ${day(late.expectedOn)}, after the start`, reference: late.code };
  }

  return { state: "BLOCKED", detail: `Short ${input.need - input.free}; nothing ordered`, reference: null };
}

/* ---------- Delays (M9) ---------- */

export function canConfirmDelay(links: readonly { status: string }[]) {
  return links.some((link) => link.status === "CONFIRMED");
}

/* ---------- Client invoices (M5) ---------- */

export function clientInvoiceStatus(amount: number, paid: number, dueOn: string, today: string): "PAID" | "UNPAID" | "OVERDUE" {
  if (paid >= amount) {
    return "PAID";
  }

  return dueOn < today ? "OVERDUE" : "UNPAID";
}

export function validateClientInvoice(input: { milestone: string; amount: number; issuedOn: string; dueOn: string; remainingContract: number }) {
  const errors: Record<string, string> = {};

  if (input.milestone.trim().length < 5) {
    errors.milestone = "Describe the milestone (at least 5 characters).";
  }

  if (!(input.amount > 0)) {
    errors.amount = "Amount must be more than zero.";
  } else if (input.amount > input.remainingContract) {
    errors.amount = `Amount cannot be more than the unbilled contract value (${input.remainingContract}).`;
  }

  if (!input.issuedOn) {
    errors.issuedOn = "Enter the invoice date.";
  }

  if (!input.dueOn) {
    errors.dueOn = "Enter the due date.";
  } else if (input.issuedOn && input.dueOn < input.issuedOn) {
    errors.dueOn = "The due date cannot be before the invoice date.";
  }

  return errors;
}

export function validateCostEntry(input: { boqItemCode: string; type: string; amount: number; date: string; today: string; description: string }) {
  const errors: Record<string, string> = {};

  if (!input.boqItemCode) {
    errors.boqItemCode = "Choose the BOQ item.";
  }

  if (!input.type) {
    errors.type = "Choose the cost type.";
  }

  if (!(input.amount > 0)) {
    errors.amount = "Amount must be more than zero.";
  }

  if (!input.date) {
    errors.date = "Enter the date.";
  } else if (input.date > input.today) {
    errors.date = "A cost cannot be dated in the future.";
  }

  if (input.description.trim().length < 5) {
    errors.description = "Describe the cost (at least 5 characters).";
  }

  return errors;
}
