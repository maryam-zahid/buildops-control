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
      } else if (warning.key === "PREDECESSOR_FORECAST" && evidence.kind === "TASK") {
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
