export const auditActionLabels: Record<
  string,
  string
> = {
  USER_CREATED: "User Created",

  USER_UPDATED: "User Updated",

  USER_ACTIVATED: "User Activated",

  USER_DEACTIVATED: "User Deactivated",

  ROLE_PERMISSION_UPDATED: "Role Permission Updated",

  PROJECT_MEMBER_ADDED: "Project Member Added",
  PROJECT_MEMBER_REMOVED: "Project Member Removed",
  PROJECT_MANAGER_ASSIGNED: "Project Manager Assigned",

  PROJECT_CREATED: "Project Created",
  PROJECT_UPDATED: "Project Updated",
  REQUIREMENT_CREATED: "Requirement Created",
  REQUIREMENT_UPDATED: "Requirement Updated",
  PHASE_CREATED: "Phase Created",
  TASK_CREATED: "Task Created",
  TASK_UPDATED: "Task Updated",
  DEPENDENCY_ADDED: "Dependency Added",
  DEPENDENCY_REMOVED: "Dependency Removed",
  TASK_SUPERVISOR_SET: "Task Supervisor Set",
  TASK_WORKER_ASSIGNED: "Worker Assigned",
  TASK_WORKER_UNASSIGNED: "Worker Unassigned",

  PROGRESS_SUBMITTED: "Progress Submitted",
  PROGRESS_RESUBMITTED: "Progress Resubmitted",
  PROGRESS_VERIFIED: "Progress Verified",
  PROGRESS_CORRECTED: "Progress Corrected",
  PROGRESS_REJECTED: "Progress Rejected",
  PROGRESS_EVIDENCE_REQUESTED: "Evidence Requested",
  DAILY_REPORT_SAVED: "Daily Report Saved",
};

export function getAuditActionLabel(
  action: string
) {
  return (
    auditActionLabels[action] ??
    action
      .toLowerCase()
      .split("_")
      .map(
        (word) =>
          word.charAt(0).toUpperCase() +
          word.slice(1)
      )
      .join(" ")
  );
}

export function getAuditActionColor(
  action: string
) {
  switch (action) {
    case "USER_CREATED":
    case "USER_ACTIVATED":
    case "PROJECT_CREATED":
    case "PROJECT_MEMBER_ADDED":
    case "PROJECT_MANAGER_ASSIGNED":
    case "PROGRESS_VERIFIED":
    case "PROGRESS_CORRECTED":
      return "text-success";

    case "USER_DEACTIVATED":
    case "PROJECT_MEMBER_REMOVED":
    case "PROGRESS_REJECTED":
      return "text-danger";

    case "USER_UPDATED":
      return "text-primary";

    default:
      return "text-foreground";
  }
}