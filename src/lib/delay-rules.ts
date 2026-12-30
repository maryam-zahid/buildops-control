/* ========================================
   DELAY TRACEABILITY RULES (MODULE 9, SRS 6.9)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.

   Readiness answers "can this task start?"; a delay report answers
   "why is it late?". When a delay is reported, the task's readiness
   blockers and warnings are offered as cause suggestions, each pointing
   at a real record. The engine never decides legal fault: a link shows
   the record and its owner, and people decide.
======================================== */

import type { ReadinessResult } from "@/lib/readiness-engine";

export const delayCauseTypes = [
  "MATERIAL_SHORTAGE",
  "LATE_PURCHASE_ORDER",
  "LATE_APPROVAL",
  "INCOMPLETE_PREDECESSOR",
  "UNAPPROVED_DRAWING",
  "FAILED_INSPECTION",
  "INSUFFICIENT_WORKFORCE",
  "UNANSWERED_RFI",
  "EQUIPMENT_BREAKDOWN",
  "WEATHER",
  "OTHER",
] as const;

export type DelayCauseTypeValue = (typeof delayCauseTypes)[number];

export const delayCauseLabels: Record<DelayCauseTypeValue, string> = {
  MATERIAL_SHORTAGE: "Material shortage",
  LATE_PURCHASE_ORDER: "Late purchase order",
  LATE_APPROVAL: "Late approval (MR, drawing, invoice)",
  INCOMPLETE_PREDECESSOR: "Incomplete predecessor task",
  UNAPPROVED_DRAWING: "Unapproved drawing",
  FAILED_INSPECTION: "Failed inspection",
  INSUFFICIENT_WORKFORCE: "Insufficient workforce",
  UNANSWERED_RFI: "Unanswered RFI",
  EQUIPMENT_BREAKDOWN: "Equipment breakdown",
  WEATHER: "Weather",
  OTHER: "Other",
};

export type DelayRecordTypeValue = "TASK" | "SITE_ISSUE" | "INSPECTION" | "ASSIGNMENT";

export type CauseSuggestion = {
  /* Stable key used by forms: "<recordType>:<recordId>". */
  key: string;
  causeType: DelayCauseTypeValue;
  recordType: DelayRecordTypeValue;
  recordId: string;
  label: string;
  detail: string;
};

export function suggestionKey(recordType: DelayRecordTypeValue, recordId: string) {
  return `${recordType}:${recordId}`;
}

const issueCause: Record<string, DelayCauseTypeValue> = {
  SHORTAGE: "MATERIAL_SHORTAGE",
  EQUIPMENT_BREAKDOWN: "EQUIPMENT_BREAKDOWN",
  DELAY: "OTHER",
  OTHER: "OTHER",
};

export function causeForIssueType(type: string): DelayCauseTypeValue {
  return issueCause[type] ?? "OTHER";
}

/* Turns a task's readiness result into cause suggestions (one per record). */

export function suggestDelayCauses(
  taskId: string,
  readiness: ReadinessResult,
  issueTypes: Readonly<Record<string, string>> = {}
): CauseSuggestion[] {
  const suggestions = new Map<string, CauseSuggestion>();

  const add = (suggestion: Omit<CauseSuggestion, "key">) => {
    const key = suggestionKey(suggestion.recordType, suggestion.recordId);
    if (!suggestions.has(key)) {
      suggestions.set(key, { key, ...suggestion });
    }
  };

  for (const check of readiness.checks) {
    if (check.state !== "BLOCKED" && check.state !== "RISK") {
      continue;
    }

    for (const evidence of check.evidence) {
      if (check.key === "PREDECESSORS" && evidence.kind === "TASK") {
        add({ causeType: "INCOMPLETE_PREDECESSOR", recordType: "TASK", recordId: evidence.id, label: evidence.label, detail: evidence.detail });
      } else if (check.key === "INSPECTION" && evidence.kind === "INSPECTION") {
        add({ causeType: "FAILED_INSPECTION", recordType: "INSPECTION", recordId: evidence.id, label: evidence.label, detail: evidence.detail });
      } else if (check.key === "ASSIGNMENT") {
        add({ causeType: "INSUFFICIENT_WORKFORCE", recordType: "ASSIGNMENT", recordId: taskId, label: evidence.label, detail: evidence.detail });
      }
    }
  }

  for (const warning of readiness.warnings) {
    for (const evidence of warning.evidence) {
      if (evidence.kind === "SITE_ISSUE") {
        add({
          causeType: causeForIssueType(issueTypes[evidence.id] ?? "OTHER"),
          recordType: "SITE_ISSUE",
          recordId: evidence.id,
          label: evidence.label,
          detail: evidence.detail,
        });
      } else if ((warning.key === "PREDECESSOR_FORECAST" || warning.key === "PREDECESSOR_BEHIND") && evidence.kind === "TASK") {
        add({ causeType: "INCOMPLETE_PREDECESSOR", recordType: "TASK", recordId: evidence.id, label: evidence.label, detail: evidence.detail });
      }
    }
  }

  return [...suggestions.values()];
}

/* Only suggestions that were offered for this task can be selected. */

export function pickSuggestions(
  offered: readonly CauseSuggestion[],
  selectedKeys: readonly string[]
): { picked: CauseSuggestion[]; unknown: string[] } {
  const byKey = new Map(offered.map((item) => [item.key, item]));
  const unique = [...new Set(selectedKeys)];

  return {
    picked: unique.filter((key) => byKey.has(key)).map((key) => byKey.get(key) as CauseSuggestion),
    unknown: unique.filter((key) => !byKey.has(key)),
  };
}

export function nextDelayCode(existingCount: number) {
  return `DL-${String(existingCount + 1).padStart(4, "0")}`;
}

/* ========================================
   PROJECT MANAGER REVIEW
   REPORTED --confirm (>= 1 confirmed link)--> CONFIRMED --resolve--> RESOLVED
   REPORTED --dismiss (note)--> DISMISSED
   Links: SUGGESTED --confirm--> CONFIRMED; any --remove (note)--> REMOVED.
   History is never deleted; removed links stay visible with the note.
======================================== */

export type DelayStatusValue = "REPORTED" | "CONFIRMED" | "DISMISSED" | "RESOLVED";
export type LinkStatusValue = "SUGGESTED" | "CONFIRMED" | "REMOVED";

const MIN_NOTE = 5;
const hasNote = (note: string | null | undefined) => (note ?? "").trim().length >= MIN_NOTE;

export function linkReviewError(
  delayStatus: DelayStatusValue,
  linkStatus: LinkStatusValue,
  decision: "CONFIRM" | "REMOVE",
  note: string | null,
  confirmedLinkCount: number
): string | null {
  if (delayStatus === "DISMISSED" || delayStatus === "RESOLVED") {
    return "This delay is closed, so its links can no longer change.";
  }

  if (decision === "CONFIRM") {
    return linkStatus === "SUGGESTED" ? null : "Only a suggested link can be confirmed.";
  }

  if (linkStatus === "REMOVED") {
    return "This link is already removed.";
  }

  if (!hasNote(note)) {
    return `Say why the link is removed (at least ${MIN_NOTE} characters).`;
  }

  if (delayStatus === "CONFIRMED" && linkStatus === "CONFIRMED" && confirmedLinkCount <= 1) {
    return "A confirmed delay needs at least one confirmed cause. Confirm another link before removing this one.";
  }

  return null;
}

export function delayDecisionError(
  status: DelayStatusValue,
  decision: "CONFIRM" | "DISMISS",
  confirmedLinkCount: number,
  note: string | null
): string | null {
  if (status !== "REPORTED") {
    return "This delay has already been decided.";
  }

  if (decision === "CONFIRM" && confirmedLinkCount === 0) {
    return "Confirm at least one cause link before confirming the delay.";
  }

  if (decision === "DISMISS" && !hasNote(note)) {
    return `Say why the delay is dismissed (at least ${MIN_NOTE} characters).`;
  }

  return null;
}

export function resolveDelayError(status: DelayStatusValue, note: string | null): string | null {
  if (status !== "CONFIRMED") {
    return "Only a confirmed delay can be resolved.";
  }

  return hasNote(note) ? null : `Say how the delay was resolved (at least ${MIN_NOTE} characters).`;
}

export function correctiveActionError(status: DelayStatusValue): string | null {
  return status === "DISMISSED" || status === "RESOLVED"
    ? "This delay is closed, so its corrective action can no longer change."
    : null;
}

/* Evidence changes: the record's state now versus when it was linked. */

export type EvidenceChange = { field: string; before: string; after: string };

export function evidenceChanges(
  before: Readonly<Record<string, unknown>>,
  after: Readonly<Record<string, unknown>> | null
): EvidenceChange[] {
  if (after === null) {
    return [{ field: "record", before: "present", after: "no longer found" }];
  }

  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])];
  const text = (value: unknown) => (value === undefined || value === null ? "—" : String(value));

  return fields
    .filter((field) => text(before[field]) !== text(after[field]))
    .map((field) => ({ field, before: text(before[field]), after: text(after[field]) }));
}

/* ---------- Readiness → Delay (SRS 6.9 §8, Recommended Addition) ----------
   "jab BLOCKED task apni planned start guzar jaye, system PM ko suggest
   karta hai 'delay report banayein' aur readiness ka responsible record
   cause ke taur par pehle se bhar deta hai."
   A task is suggested when it is BLOCKED, has not started, its planned
   start date is before today, and it has no open (reported or confirmed)
   delay yet. Dates are compared as YYYY-MM-DD (UTC). */

export type DelaySuggestionRow = {
  taskId: string;
  taskStatus: string;
  plannedStart: string | null;
  readiness: { status: string };
};

export function overdueBlockedTasks<T extends DelaySuggestionRow>(rows: readonly T[], today: string, openDelayTaskIds: ReadonlySet<string>): T[] {
  const day = today.slice(0, 10);

  return rows.filter(
    (row) =>
      row.readiness.status === "BLOCKED" &&
      row.taskStatus === "NOT_STARTED" &&
      row.plannedStart !== null &&
      row.plannedStart.slice(0, 10) < day &&
      !openDelayTaskIds.has(row.taskId)
  );
}

/* ---------- Project delay summary (SRS 6.9 §4, §9, §14) ----------
   "summary (delays by cause type, total impact)". Dismissed reports are
   left out. The impact is the project-finish change recorded for each
   delay when the Project Manager confirmed it; the total adds those
   figures, counting a negative or missing figure as 0. */

export type DelaySummaryInput = {
  causeType: DelayCauseTypeValue;
  status: DelayStatusValue;
  confirmedImpactDays: number | null;
};

export type DelayCauseSummary = {
  causeType: DelayCauseTypeValue;
  label: string;
  count: number;
  confirmed: number;
  impactDays: number;
};

export function summarizeDelays(delays: readonly DelaySummaryInput[]) {
  const byCause = new Map<DelayCauseTypeValue, DelayCauseSummary>();
  let totalImpactDays = 0;
  let counted = 0;

  for (const delay of delays) {
    if (delay.status === "DISMISSED") continue;
    counted += 1;

    const entry = byCause.get(delay.causeType) ?? {
      causeType: delay.causeType,
      label: delayCauseLabels[delay.causeType],
      count: 0,
      confirmed: 0,
      impactDays: 0,
    };
    entry.count += 1;

    if (delay.status === "CONFIRMED" || delay.status === "RESOLVED") {
      const days = Math.max(0, delay.confirmedImpactDays ?? 0);
      entry.confirmed += 1;
      entry.impactDays += days;
      totalImpactDays += days;
    }

    byCause.set(delay.causeType, entry);
  }

  const causes = [...byCause.values()].sort((a, b) => b.count - a.count || b.impactDays - a.impactDays || a.label.localeCompare(b.label));

  return { counted, totalImpactDays, causes };
}
