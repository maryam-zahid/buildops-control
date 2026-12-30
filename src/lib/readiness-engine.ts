/* ========================================
   TASK READINESS ENGINE (MODULE 8, SRS 6.8)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.

   Six checks per task (five conditions + no blocking RFI):
     1 Predecessors complete        LIVE (tasks, verification, hold point)
     2 Materials available          not evaluated (Module 4 is demo)
     3 Assignment                   LIVE (supervisor / workers)
     4 Drawing approved             not evaluated (Module 7 is demo)
     5 Inspection                   LIVE for hold-point inspections
     6 No blocking RFI              not evaluated (Module 6 RFIs are demo)
   Warnings (AT RISK, never BLOCKED): potential schedule issue (SRS 6.8:
   a predecessor's forecast finish is after the task's planned start, or
   the task is critical and a predecessor is behind its planned progress),
   schedule not calculated, open site issues, planned start already passed.

   BLOCKED  = at least one check is blocked.
   AT_RISK  = nothing blocked, but a check or warning carries a risk.
   READY    = every evaluated check passes and there is no warning.

   Two kinds of "no result" are kept apart:
   - NOT_APPLICABLE: the task data says the check does not apply
     (no predecessor tasks; no drawing reference on the task, as in the
     SRS error table). It is not missing and is not counted.
   - NOT_EVALUATED: the check applies or may apply, but its module is not
     live yet (materials, blocking RFIs, a referenced drawing). Applicability
     is unknown, so it is never assumed unnecessary; it is counted.
   Neither changes the status (the calculation rules stay the same), but
   every label shows the count, and an unqualified "Ready" is shown only
   when nothing is unevaluated and there is no warning (fullyReady).
======================================== */

export type ReadinessStatus = "READY" | "AT_RISK" | "BLOCKED";

export type CheckState = "OK" | "RISK" | "BLOCKED" | "NOT_APPLICABLE" | "NOT_EVALUATED";

export type CheckKey =
  | "PREDECESSORS"
  | "MATERIALS"
  | "ASSIGNMENT"
  | "DRAWING"
  | "INSPECTION"
  | "RFI";

export type WarningKey =
  | "SITE_ISSUE"
  | "START_PASSED"
  | "PREDECESSOR_FORECAST"
  | "PREDECESSOR_BEHIND"
  | "NO_SCHEDULE";

export type EvidenceKind = "TASK" | "SITE_ISSUE" | "INSPECTION" | "ASSIGNMENT";

/* The record that explains a result; screens turn it into a link. */
export type Evidence = {
  kind: EvidenceKind;
  id: string;
  label: string;
  detail: string;
};

export type CheckResult = {
  key: CheckKey;
  label: string;
  state: CheckState;
  detail: string;
  evidence: Evidence[];
};

export type WarningResult = {
  key: WarningKey;
  detail: string;
  evidence: Evidence[];
};

export type TaskStatusValue =
  | "NOT_STARTED"
  | "IN_PROGRESS"
  | "AWAITING_INSPECTION"
  | "COMPLETED";

export type ReadinessPredecessor = {
  id: string;
  name: string;
  status: TaskStatusValue;
  progressPercent: number;
  requiresHoldPoint: boolean;
  lastInspectionResult: "PASS" | "FAIL" | null;
  /* Exclusive finish offset (days from project start) from the forecast. */
  forecastFinish: number | null;
  /* Progress the plan expects by today (0-100), or null when not scheduled. */
  plannedPercent: number | null;
};

export type ReadinessIssue = {
  id: string;
  code: string;
  type: "DELAY" | "EQUIPMENT_BREAKDOWN" | "SHORTAGE" | "OTHER";
  description: string;
  estimatedDelayDays: number | null;
};

export type ReadinessInput = {
  task: {
    id: string;
    name: string;
    status: TaskStatusValue;
    /* Day offset of the planned (CPM) start; null when not scheduled. */
    plannedStart: number | null;
    isCritical: boolean;
    supervisorName: string | null;
    activeWorkerCount: number;
    drawingReference: string | null;
    lastInspection: {
      id: string;
      code: string;
      result: "PASS" | "FAIL";
      failureReason: string | null;
    } | null;
  };
  predecessors: readonly ReadinessPredecessor[];
  openIssues: readonly ReadinessIssue[];
  todayOffset: number;
};

export type ReadinessResult = {
  status: ReadinessStatus;
  checks: CheckResult[];
  warnings: WarningResult[];
  /* One line for badges and lists: the first blocker or risk. */
  summary: string;
  /* Applicable checks whose module is not live yet. */
  notEvaluatedCount: number;
  /* READY with every applicable check evaluated and no warning. */
  fullyReady: boolean;
  /* What every screen shows, e.g. "Live checks passed · 2 not evaluated". */
  label: string;
};

const issueTypeLabels: Record<ReadinessIssue["type"], string> = {
  DELAY: "Delay",
  EQUIPMENT_BREAKDOWN: "Equipment breakdown",
  SHORTAGE: "Material shortage",
  OTHER: "Site issue",
};

function plural(count: number, word: string) {
  return `${count} ${word}${count === 1 ? "" : "s"}`;
}

/* ---------- Check 1: predecessors ---------- */

function predecessorState(predecessor: ReadinessPredecessor): string {
  if (predecessor.status === "AWAITING_INSPECTION") {
    return "100% verified, waiting for hold-point inspection";
  }

  if (predecessor.requiresHoldPoint && predecessor.lastInspectionResult === "FAIL" && predecessor.progressPercent >= 100) {
    return "hold-point inspection failed, waiting for re-inspection";
  }

  return `${predecessor.progressPercent}% verified`;
}

export function checkPredecessors(input: ReadinessInput): CheckResult {
  const unfinished = input.predecessors.filter((item) => item.status !== "COMPLETED");

  if (input.predecessors.length === 0) {
    return { key: "PREDECESSORS", label: "Predecessors complete", state: "NOT_APPLICABLE", detail: "No predecessor tasks (not applicable).", evidence: [] };
  }

  if (unfinished.length === 0) {
    return {
      key: "PREDECESSORS",
      label: "Predecessors complete",
      state: "OK",
      detail: `All ${plural(input.predecessors.length, "predecessor")} completed (inspections passed where required).`,
      evidence: [],
    };
  }

  return {
    key: "PREDECESSORS",
    label: "Predecessors complete",
    state: "BLOCKED",
    detail: `${plural(unfinished.length, "predecessor")} not completed: ${unfinished
      .map((item) => `${item.name} (${predecessorState(item)})`)
      .join("; ")}.`,
    evidence: unfinished.map((item) => ({
      kind: "TASK" as const,
      id: item.id,
      label: item.name,
      detail: predecessorState(item),
    })),
  };
}

/* ---------- Check 3: assignment ----------
   SRS 6.8 condition 3: "Site Supervisor ya workforce assigned".
   The SRS adopts option (a): either one is enough. */

export function checkAssignment(input: ReadinessInput): CheckResult {
  const { supervisorName, activeWorkerCount } = input.task;
  const base = { key: "ASSIGNMENT" as const, label: "Supervisor or workforce assigned" };

  if (!supervisorName && activeWorkerCount === 0) {
    return {
      ...base,
      state: "BLOCKED",
      detail: "Nobody is assigned: no site supervisor and no workers.",
      evidence: [{ kind: "ASSIGNMENT", id: input.task.id, label: "Task team", detail: "No supervisor, 0 workers" }],
    };
  }

  const team = [
    supervisorName ? `Supervisor ${supervisorName}` : "no supervisor",
    plural(activeWorkerCount, "worker"),
  ].join(", ");

  return { ...base, state: "OK", detail: `Assigned: ${team}.`, evidence: [] };
}

/* ---------- Check 5: inspection (hold point) ---------- */

export function checkInspection(input: ReadinessInput): CheckResult {
  const base = { key: "INSPECTION" as const, label: "No failed inspection" };
  const last = input.task.lastInspection;

  if (last?.result === "FAIL") {
    return {
      ...base,
      state: "BLOCKED",
      detail: `${last.code} failed${last.failureReason ? `: ${last.failureReason}` : ""}. Correct the work and re-inspect.`,
      evidence: [{ kind: "INSPECTION", id: last.id, label: last.code, detail: "Failed hold-point inspection" }],
    };
  }

  return {
    ...base,
    state: "OK",
    detail: "No failed hold-point inspection on this task. Defects and checklist inspections are tracked in Quality (demo) and are not part of this result.",
    evidence: [],
  };
}

/* ---------- Checks that wait for demo modules ---------- */

export function notEvaluatedChecks(input: ReadinessInput): CheckResult[] {
  const drawing: CheckResult = input.task.drawingReference
    ? {
        key: "DRAWING",
        label: "Drawing approved",
        state: "NOT_EVALUATED",
        detail: `Needs drawing ${input.task.drawingReference}. Drawing approval (Module 7) is not live yet, so it is not checked.`,
        evidence: [],
      }
    : {
        key: "DRAWING",
        label: "Drawing approved",
        state: "NOT_APPLICABLE",
        detail: "No drawing reference on this task, so no drawing approval is required (not applicable).",
        evidence: [],
      };

  return [
    {
      key: "MATERIALS",
      label: "Materials available",
      state: "NOT_EVALUATED",
      detail: "Stock and purchase orders (Module 4) are not live yet, so materials are not checked. Whether this task needs materials is not known yet, so the check is not skipped.",
      evidence: [],
    },
    drawing,
    {
      key: "RFI",
      label: "No blocking RFI",
      state: "NOT_EVALUATED",
      detail: "RFIs (Module 6) are not live yet, so blocking RFIs are not checked. Open RFIs cannot be ruled out.",
      evidence: [],
    },
  ];
}

/* ---------- Warnings ---------- */

export function readinessWarnings(input: ReadinessInput): WarningResult[] {
  const warnings: WarningResult[] = [];
  const { task, todayOffset } = input;

  for (const issue of input.openIssues) {
    warnings.push({
      key: "SITE_ISSUE",
      detail: `Open ${issueTypeLabels[issue.type].toLowerCase()} ${issue.code}${issue.estimatedDelayDays ? ` (about ${plural(issue.estimatedDelayDays, "day")})` : ""}: ${issue.description}`,
      evidence: [{ kind: "SITE_ISSUE", id: issue.id, label: issue.code, detail: issueTypeLabels[issue.type] }],
    });
  }

  if (task.plannedStart === null) {
    warnings.push({ key: "NO_SCHEDULE", detail: "The schedule has not been calculated for this task, so its dates cannot be checked.", evidence: [] });
    return warnings;
  }

  if (task.status === "NOT_STARTED" && task.plannedStart < todayOffset) {
    warnings.push({
      key: "START_PASSED",
      detail: `The planned start was ${plural(todayOffset - task.plannedStart, "day")} ago and no work has been verified yet.`,
      evidence: [],
    });
  }

  for (const predecessor of input.predecessors) {
    if (predecessor.status === "COMPLETED" || predecessor.forecastFinish === null) {
      continue;
    }

    const late = predecessor.forecastFinish - task.plannedStart;

    if (late > 0) {
      warnings.push({
        key: "PREDECESSOR_FORECAST",
        detail: `${predecessor.name} is forecast to finish ${plural(late, "day")} after this task's planned start.`,
        evidence: [{ kind: "TASK", id: predecessor.id, label: predecessor.name, detail: "Forecast finish after planned start" }],
      });
    }
  }

  // SRS 6.8: "ya task critical hai aur predecessor apni planned progress se peeche hai".
  if (task.isCritical) {
    for (const predecessor of input.predecessors) {
      if (predecessor.status === "COMPLETED" || predecessor.plannedPercent === null) {
        continue;
      }

      const gap = Math.round((predecessor.plannedPercent - predecessor.progressPercent) * 10) / 10;

      if (gap > 0) {
        warnings.push({
          key: "PREDECESSOR_BEHIND",
          detail: `This task is critical and ${predecessor.name} is behind its planned progress (${predecessor.progressPercent}% verified, ${predecessor.plannedPercent}% planned by today).`,
          evidence: [{ kind: "TASK", id: predecessor.id, label: predecessor.name, detail: `${gap} points behind plan` }],
        });
      }
    }
  }

  return warnings;
}

/* ---------- Status ---------- */

export function combineStatus(checks: readonly CheckResult[], warnings: readonly WarningResult[]): ReadinessStatus {
  if (checks.some((check) => check.state === "BLOCKED")) {
    return "BLOCKED";
  }

  if (warnings.length > 0 || checks.some((check) => check.state === "RISK")) {
    return "AT_RISK";
  }

  return "READY";
}

const checkOrder: CheckKey[] = ["PREDECESSORS", "MATERIALS", "ASSIGNMENT", "DRAWING", "INSPECTION", "RFI"];

/* Display label: the status, qualified by the number of unevaluated checks. */

export function readinessLabel(status: ReadinessStatus, notEvaluatedCount: number): string {
  const suffix = notEvaluatedCount > 0 ? ` · ${notEvaluatedCount} not evaluated` : "";

  if (status === "BLOCKED") {
    return `Blocked${suffix}`;
  }

  if (status === "AT_RISK") {
    return `At risk${suffix}`;
  }

  return notEvaluatedCount > 0 ? `Live checks passed${suffix}` : "Ready";
}

export function countNotEvaluated(checks: readonly CheckResult[]): number {
  return checks.filter((check) => check.state === "NOT_EVALUATED").length;
}

export function evaluateTaskReadiness(input: ReadinessInput): ReadinessResult {
  const checks = [
    checkPredecessors(input),
    checkAssignment(input),
    checkInspection(input),
    ...notEvaluatedChecks(input),
  ].sort((a, b) => checkOrder.indexOf(a.key) - checkOrder.indexOf(b.key));

  const warnings = readinessWarnings(input);
  const status = combineStatus(checks, warnings);

  const firstBlocked = checks.find((check) => check.state === "BLOCKED");
  const firstRisk = checks.find((check) => check.state === "RISK");

  const notEvaluated = checks.filter((check) => check.state === "NOT_EVALUATED");
  const notEvaluatedCount = notEvaluated.length;
  const pending =
    notEvaluatedCount > 0
      ? ` Not evaluated yet: ${notEvaluated.map((check) => check.label.toLowerCase()).join(", ")}.`
      : "";

  const summary =
    status === "BLOCKED"
      ? `${(firstBlocked as CheckResult).detail}${pending}`
      : status === "AT_RISK"
        ? `${firstRisk?.detail ?? warnings[0]?.detail ?? "At risk"}${pending}`
        : notEvaluatedCount > 0
          ? `All live checks pass, but this is not full readiness.${pending}`
          : "All applicable checks pass.";

  return {
    status,
    checks,
    warnings,
    summary,
    notEvaluatedCount,
    fullyReady: status === "READY" && notEvaluatedCount === 0,
    label: readinessLabel(status, notEvaluatedCount),
  };
}

/* Progress the plan expects for one task by a day offset (linear over its
   planned days; same rule as the S-curve's planned line). */

export function plannedPercentByDay(
  plannedStart: number | null,
  plannedFinish: number | null,
  dayOffset: number
): number | null {
  if (plannedStart === null || plannedFinish === null) {
    return null;
  }

  // Count today as worked: by the end of today the plan expects that much.
  const elapsed = dayOffset + 1 - plannedStart;
  const duration = Math.max(1, plannedFinish - plannedStart);
  const percent = Math.min(100, Math.max(0, (elapsed / duration) * 100));

  return Math.round(percent * 10) / 10;
}

/* Look-ahead (SRS 6.8 section 7): tasks that are not started and whose
   planned start is within the next N days (overdue starts included).
   Started tasks are outside the window; the board can still list them
   under "All unfinished tasks", and Task Details always shows readiness. */

export const READINESS_LOOK_AHEAD_DAYS = 14;

export function isInLookAhead(
  status: TaskStatusValue,
  plannedStart: number | null,
  todayOffset: number,
  lookAheadDays = READINESS_LOOK_AHEAD_DAYS
): boolean {
  if (status !== "NOT_STARTED") {
    return false;
  }

  return plannedStart === null || plannedStart <= todayOffset + lookAheadDays;
}
