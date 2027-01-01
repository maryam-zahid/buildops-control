import { Role } from "@/generated/prisma/enums";

/* ========================================
   PERMISSION DEFINITIONS
======================================== */

export const Permission = {
  DASHBOARD_VIEW: "DASHBOARD_VIEW",

  ADMINISTRATION_VIEW: "ADMINISTRATION_VIEW",

  USER_VIEW: "USER_VIEW",
  USER_CREATE: "USER_CREATE",
  USER_UPDATE: "USER_UPDATE",
  USER_ASSIGN_ROLE: "USER_ASSIGN_ROLE",
  USER_CHANGE_STATUS: "USER_CHANGE_STATUS",

  AUDIT_VIEW: "AUDIT_VIEW",

  PERMISSION_VIEW: "PERMISSION_VIEW",
  PERMISSION_MANAGE: "PERMISSION_MANAGE",

  // Module 1: project access
  PROJECT_MEMBER_MANAGE: "PROJECT_MEMBER_MANAGE",
  PROJECT_CREATE: "PROJECT_CREATE",

  // Module 2: projects, planning and CPM
  PROJECT_VIEW: "PROJECT_VIEW",
  PROJECT_MANAGE: "PROJECT_MANAGE",
  REQUIREMENT_MANAGE: "REQUIREMENT_MANAGE",
  TASK_VIEW: "TASK_VIEW",
  TASK_MANAGE: "TASK_MANAGE",
  TASK_ASSIGN: "TASK_ASSIGN",

  // Module 3: site reporting and verification
  PROGRESS_SUBMIT: "PROGRESS_SUBMIT",
  PROGRESS_VERIFY: "PROGRESS_VERIFY",
  PROGRESS_VIEW: "PROGRESS_VIEW",
  DAILY_REPORT_MANAGE: "DAILY_REPORT_MANAGE",

  // Hold-point inspection PASS / FAIL (Module 6 inspection table, live for hold points)
  INSPECTION_RECORD: "INSPECTION_RECORD",

  // Read-only monitoring of a project's site records
  SITE_REPORT_VIEW: "SITE_REPORT_VIEW",

  // Site issue reports (Module 3, saved in the SiteIssue table)
  SITE_ISSUE_REPORT: "SITE_ISSUE_REPORT",

  // Module 10: notifications (frontend on demo data)
  NOTIFICATION_VIEW: "NOTIFICATION_VIEW",

  // Module 5: CostTrace BOQ, estimated cost and budget changes (frontend on demo data)
  COST_VIEW: "COST_VIEW",

  // Module 4: procurement stock and material requests (frontend on demo data)
  PROCUREMENT_VIEW: "PROCUREMENT_VIEW",
  // Module 4 (live): company-wide material catalogue
  MATERIAL_MANAGE: "MATERIAL_MANAGE",
  // Module 4 (live): company-wide supplier register
  SUPPLIER_MANAGE: "SUPPLIER_MANAGE",
  // Module 4 (live): equipment register, breakdowns and repairs
  EQUIPMENT_MANAGE: "EQUIPMENT_MANAGE",
  // Module 2/4 (live): allocate and release equipment on project tasks (FR-10)
  EQUIPMENT_ALLOCATE: "EQUIPMENT_ALLOCATE",

  // Module 7: drawings and approvals (frontend on demo data)
  DRAWING_VIEW: "DRAWING_VIEW",

  // Module 6: inspections, defects and RFIs (frontend on demo data)
  QUALITY_VIEW: "QUALITY_VIEW",

  // Module 8: task readiness board (frontend on demo data)
  READINESS_VIEW: "READINESS_VIEW",

  // Module 9: delay reports and delay chain (live)
  DELAY_VIEW: "DELAY_VIEW",
  // Module 9: confirm / remove cause links, decide and resolve delays
  DELAY_MANAGE: "DELAY_MANAGE",

  // Module 4 (live): material rate log
  RATE_MANAGE: "RATE_MANAGE",

  // Module 5 (live): Project Manager prepares the BOQ draft
  BOQ_MANAGE: "BOQ_MANAGE",

  // Module 5 (live): Client approves and locks the BOQ (cost baseline)
  BOQ_APPROVE: "BOQ_APPROVE",

  // Module 5 (live): raise a budget change request after the BOQ is locked
  BUDGET_CHANGE_REQUEST: "BUDGET_CHANGE_REQUEST",

  // Module 5 (live): Project Manager approves or rejects budget change requests
  BUDGET_CHANGE_DECIDE: "BUDGET_CHANGE_DECIDE",

  // Project Manager approvals inbox (frontend on demo data)
  APPROVAL_VIEW: "APPROVAL_VIEW",
} as const;

export type Permission =
  (typeof Permission)[keyof typeof Permission];

/* ========================================
   ALL REGISTERED PERMISSIONS
======================================== */

export const allPermissions: readonly Permission[] =
  Object.freeze(Object.values(Permission));

/* ========================================
   ROLE-PERMISSION MAPPING
======================================== */

export const rolePermissions: Readonly<
  Record<Role, readonly Permission[]>
> = {
  [Role.SYSTEM_ADMIN]: allPermissions,

  [Role.PROJECT_MANAGER]: [
    Permission.DASHBOARD_VIEW,
    Permission.PROJECT_VIEW,
    Permission.PROJECT_MANAGE,
    Permission.REQUIREMENT_MANAGE,
    Permission.TASK_VIEW,
    Permission.TASK_MANAGE,
    Permission.TASK_ASSIGN,
    Permission.PROGRESS_VIEW,
    Permission.SITE_REPORT_VIEW,
    Permission.NOTIFICATION_VIEW,
    Permission.COST_VIEW,
    Permission.PROCUREMENT_VIEW,
    Permission.DRAWING_VIEW,
    Permission.QUALITY_VIEW,
    Permission.READINESS_VIEW,
    Permission.DELAY_VIEW,
    Permission.DELAY_MANAGE,
    Permission.EQUIPMENT_ALLOCATE,
    Permission.APPROVAL_VIEW,
    Permission.BOQ_MANAGE,
    Permission.BUDGET_CHANGE_REQUEST,
    Permission.BUDGET_CHANGE_DECIDE,
  ],

  [Role.SITE_SUPERVISOR]: [
    Permission.DASHBOARD_VIEW,
    Permission.PROJECT_VIEW,
    Permission.TASK_VIEW,
    Permission.TASK_ASSIGN,
    Permission.PROGRESS_VERIFY,
    Permission.PROGRESS_VIEW,
    Permission.DAILY_REPORT_MANAGE,
    Permission.INSPECTION_RECORD,
    Permission.SITE_REPORT_VIEW,
    Permission.NOTIFICATION_VIEW,
    Permission.SITE_ISSUE_REPORT,
    Permission.COST_VIEW,
    Permission.DRAWING_VIEW,
    Permission.QUALITY_VIEW,
    Permission.READINESS_VIEW,
    Permission.DELAY_VIEW,
    Permission.BUDGET_CHANGE_REQUEST,
  ],

  [Role.WORKER]: [
    Permission.DASHBOARD_VIEW,
    Permission.TASK_VIEW,
    Permission.PROGRESS_SUBMIT,
    Permission.NOTIFICATION_VIEW,
    Permission.SITE_ISSUE_REPORT,
  ],

  [Role.PROCUREMENT_OFFICER]: [
    Permission.DASHBOARD_VIEW,
    Permission.PROJECT_VIEW,
    Permission.NOTIFICATION_VIEW,
    Permission.COST_VIEW,
    Permission.PROCUREMENT_VIEW,
    Permission.MATERIAL_MANAGE,
    Permission.SUPPLIER_MANAGE,
    Permission.EQUIPMENT_MANAGE,
    Permission.RATE_MANAGE,
  ],

  [Role.ARCHITECT]: [
    Permission.DASHBOARD_VIEW,
    Permission.PROJECT_VIEW,
    Permission.NOTIFICATION_VIEW,
    Permission.DRAWING_VIEW,
    Permission.QUALITY_VIEW,
  ],

  [Role.CLIENT]: [
    Permission.DASHBOARD_VIEW,
    Permission.PROJECT_VIEW,
    Permission.PROGRESS_VIEW,
    Permission.NOTIFICATION_VIEW,
    Permission.DRAWING_VIEW,
    Permission.BOQ_APPROVE,
  ],
};

/* ========================================
   PERMISSION HELPERS
======================================== */

export function getPermissionsByRole(
  role: Role
): readonly Permission[] {
  return rolePermissions[role] ?? [];
}

export function hasPermission(
  role: Role,
  permission: Permission
): boolean {
  return getPermissionsByRole(role).includes(
    permission
  );
}

export function hasAllPermissions(
  role: Role,
  permissions: readonly Permission[]
): boolean {
  return permissions.every((permission) =>
    hasPermission(role, permission)
  );
}

export function hasAnyPermission(
  role: Role,
  permissions: readonly Permission[]
): boolean {
  return permissions.some((permission) =>
    hasPermission(role, permission)
  );
}