/* ========================================
   PROJECT STATUS RULES (MODULE 2/3)
   Pure functions: no database or framework imports,
   so they can be tested with node:test.

   PLANNING  -> plan is being built; no site work yet.
   ACTIVE    -> plan approved (baseline set); site work runs.
   ON_HOLD   -> site work paused; reviews and planning continue.
   COMPLETED -> read-only.
======================================== */

export type ProjectStatusValue = "PLANNING" | "ACTIVE" | "ON_HOLD" | "COMPLETED";

export type SiteActivity =
  | "SUBMIT_PROGRESS"
  | "REVIEW_PROGRESS"
  | "DAILY_REPORT"
  | "REPORT_ISSUE"
  | "RESOLVE_ISSUE"
  | "RECORD_INSPECTION"
  | "REPORT_DELAY";

const statusNames: Record<ProjectStatusValue, string> = {
  PLANNING: "in planning",
  ACTIVE: "active",
  ON_HOLD: "on hold",
  COMPLETED: "completed",
};

// Which project statuses allow each kind of site activity.

const siteActivityStatuses: Record<SiteActivity, ProjectStatusValue[]> = {
  SUBMIT_PROGRESS: ["ACTIVE"],
  DAILY_REPORT: ["ACTIVE"],
  // Work already submitted can still be reviewed while the site is paused.
  REVIEW_PROGRESS: ["ACTIVE", "ON_HOLD"],
  // Problems can be raised and closed while the site is paused.
  REPORT_ISSUE: ["ACTIVE", "ON_HOLD"],
  RESOLVE_ISSUE: ["ACTIVE", "ON_HOLD"],
  // Inspecting work that is already done, like reviewing progress.
  RECORD_INSPECTION: ["ACTIVE", "ON_HOLD"],
  // A paused site is often the reason for a delay.
  REPORT_DELAY: ["ACTIVE", "ON_HOLD"],
};

const siteActivityNames: Record<SiteActivity, string> = {
  SUBMIT_PROGRESS: "Progress can be submitted",
  REVIEW_PROGRESS: "Progress can be reviewed",
  DAILY_REPORT: "Daily site reports can be saved",
  REPORT_ISSUE: "Site issues can be reported",
  RESOLVE_ISSUE: "Site issues can be resolved",
  RECORD_INSPECTION: "Inspections can be recorded",
  REPORT_DELAY: "Delays can be reported",
};

/* Returns an error message, or null when the activity is allowed. */

export function siteActivityError(
  status: ProjectStatusValue,
  activity: SiteActivity
): string | null {
  const allowed = siteActivityStatuses[activity];

  if (allowed.includes(status)) {
    return null;
  }

  const where = allowed.map((value) => statusNames[value]).join(" or ");

  return `${siteActivityNames[activity]} only while the project is ${where}. This project is ${statusNames[status]}.`;
}

/* Planning (phases, tasks, dependencies, team) is locked once completed. */

export function planEditError(status: ProjectStatusValue): string | null {
  return status === "COMPLETED"
    ? "This project is completed, so its plan can no longer be changed."
    : null;
}

/* Manual status change by the Project Manager. */

export type StatusChangeContext = {
  hasBaseline: boolean;
  unfinishedTaskCount: number;
};

export function statusChangeError(
  from: ProjectStatusValue,
  to: ProjectStatusValue,
  context: StatusChangeContext
): string | null {
  if (from === to) {
    return null;
  }

  if (to === "ACTIVE" && !context.hasBaseline) {
    return 'Approve the plan on the Schedule page first; approving sets the baseline and makes the project active.';
  }

  if (to === "PLANNING" && context.hasBaseline) {
    return "The plan is already approved. Put the project on hold instead of moving it back to planning.";
  }

  if (to === "COMPLETED" && context.unfinishedTaskCount > 0) {
    const count = context.unfinishedTaskCount;
    return `${count} task${count === 1 ? " is" : "s are"} not completed yet, so the project cannot be marked completed.`;
  }

  return null;
}

/* Plan approval: first baseline (PLANNING) or a re-baseline later. */

export type PlanCheckTask = {
  name: string;
  durationDays: number;
  supervisorId: string | null;
  hasSchedule: boolean;
};

export function planApprovalProblems(
  status: ProjectStatusValue,
  tasks: readonly PlanCheckTask[]
): string[] {
  const problems: string[] = [];

  if (status === "COMPLETED") {
    problems.push("This project is completed.");
    return problems;
  }

  if (tasks.length === 0) {
    problems.push("Add at least one task before approving the plan.");
    return problems;
  }

  const listNames = (items: readonly PlanCheckTask[]) => {
    const names = items.slice(0, 3).map((task) => task.name).join(", ");
    return items.length > 3 ? `${names} and ${items.length - 3} more` : names;
  };

  const withoutDuration = tasks.filter((task) => task.durationDays < 1);
  if (withoutDuration.length > 0) {
    problems.push(`Set a duration for: ${listNames(withoutDuration)}.`);
  }

  const withoutSupervisor = tasks.filter((task) => !task.supervisorId);
  if (withoutSupervisor.length > 0) {
    problems.push(`Assign a site supervisor to: ${listNames(withoutSupervisor)}.`);
  }

  const withoutSchedule = tasks.filter((task) => !task.hasSchedule);
  if (withoutSchedule.length > 0) {
    problems.push(`The schedule has not been calculated for: ${listNames(withoutSchedule)}.`);
  }

  return problems;
}
