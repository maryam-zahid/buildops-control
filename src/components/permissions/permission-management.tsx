"use client";

import {
  useActionState,
  useState,
} from "react";

import { Role } from "@/generated/prisma/enums";

import { roleLabels } from "@/constants/roles";

import {
  Permission,
} from "@/constants/permissions";

import {
  updateRolePermissionAction,
} from "@/actions/permission.actions";

import type {
  ActionState,
} from "@/types/action.types";

import Button from "@/components/ui/button";

/* ========================================
   TYPES
======================================== */

type PermissionDetail = {
  permissionKey: Permission;
  isGranted: boolean;
  defaultGranted: boolean;
  isMandatory: boolean;
  isProtected: boolean;
  isAllowed: boolean;
  isConfigurable: boolean;
  override: boolean | null;
};

type RolePermissionGroup = {
  role: Role;
  permissions: PermissionDetail[];
};

type PermissionManagementProps = {
  matrix: RolePermissionGroup[];
};

/* ========================================
   PERMISSION LABELS
======================================== */

const permissionLabels: Record<
  Permission,
  string
> = {
  DASHBOARD_VIEW: "View Dashboard",

  ADMINISTRATION_VIEW:
    "View Administration",

  USER_VIEW: "View Users",

  USER_CREATE: "Create Users",

  USER_UPDATE: "Update Users",

  USER_ASSIGN_ROLE: "Assign User Roles",

  USER_CHANGE_STATUS:
    "Activate or Deactivate Users",

  AUDIT_VIEW: "View Audit Logs",

  PERMISSION_VIEW: "View Permissions",

  PERMISSION_MANAGE: "Manage Permissions",

  PROJECT_MEMBER_MANAGE: "Manage Project Access",
  PROJECT_CREATE: "Create Projects",

  PROJECT_VIEW: "View Projects",

  PROJECT_MANAGE: "Create and Update Projects",

  REQUIREMENT_MANAGE: "Manage Client Requirements",

  TASK_VIEW: "View Tasks",

  TASK_MANAGE: "Plan Tasks and Dependencies",

  TASK_ASSIGN: "Assign Supervisors and Workers",

  PROGRESS_SUBMIT: "Submit Work Progress",

  PROGRESS_VERIFY: "Verify Work Progress",

  PROGRESS_VIEW: "View Verified Progress",

  DAILY_REPORT_MANAGE: "Manage Daily Site Reports",
  INSPECTION_RECORD: "Record Hold-point Inspections",
  SITE_REPORT_VIEW: "View Project Site Reports",
  SITE_ISSUE_REPORT: "Report Site Issues",
  NOTIFICATION_VIEW: "View Notifications",
  COST_VIEW: "View BOQ and Cost Screens",
  PROCUREMENT_VIEW: "View Procurement, Equipment and Supplier Invoices",
  MATERIAL_MANAGE: "Manage Material Catalogue",
  SUPPLIER_MANAGE: "Manage Supplier Register",
  EQUIPMENT_MANAGE: "Manage Equipment Register and Repairs",
  EQUIPMENT_ALLOCATE: "Allocate Equipment to Tasks",
  DRAWING_VIEW: "View Drawings and Approvals",
  QUALITY_VIEW: "View Inspections, Defects and RFIs",
  READINESS_VIEW: "View Task Readiness",
  DELAY_VIEW: "View Delay Reports",
  DELAY_MANAGE: "Review and Resolve Delays",
  RATE_MANAGE: "Record Material Rates",
  BOQ_MANAGE: "Prepare the BOQ",
  BOQ_APPROVE: "Approve and Lock the BOQ",
  BUDGET_CHANGE_REQUEST: "Raise Budget Change Requests",
  BUDGET_CHANGE_DECIDE: "Decide Budget Change Requests",
  APPROVAL_VIEW: "View Approvals Inbox",
};

/* ========================================
   ACTION STATE
======================================== */

const initialState: ActionState = {
  success: false,
  message: "",
};

/* ========================================
   PERMISSION ROW
======================================== */

function PermissionRow({
  role,
  permission,
}: {
  role: Role;
  permission: PermissionDetail;
}) {
  const [state, formAction, isPending] =
    useActionState(
      updateRolePermissionAction,
      initialState
    );

  const status = permission.isGranted
    ? "Granted"
    : "Denied";

  const source =
    permission.override === null
      ? "System default"
      : "Custom override";

  const restriction =
    role === Role.SYSTEM_ADMIN
      ? "Administrator protected"
      : permission.isMandatory
        ? "Mandatory"
        : permission.isProtected
          ? "Administrator only"
          : !permission.isAllowed
            ? "Outside role boundaries"
            : permission.isConfigurable
              ? "Configurable"
              : "System managed";

  return (
    <div className="space-y-4 border-b border-border p-4 last:border-b-0 tablet:p-5">

      <div className="flex flex-col gap-4 desktop:flex-row desktop:items-center desktop:justify-between">

        <div className="min-w-0 flex-1">

          <h3 className="font-medium text-foreground">
            {permissionLabels[
              permission.permissionKey
            ]}
          </h3>

          <p className="mt-1 break-all text-xs text-muted">
            {permission.permissionKey}
          </p>

          <p className="mt-2 text-sm text-muted">
            {restriction}
          </p>

        </div>

        <div className="flex flex-wrap items-center gap-3">

          <span
            className={`rounded-full px-3 py-1 text-xs font-medium ${
              permission.isGranted
                ? "bg-green-50 text-green-700"
                : "bg-slate-100 text-slate-600"
            }`}
          >
            {status}
          </span>

          <span className="text-xs text-muted">
            {source}
          </span>

        </div>

        {permission.isConfigurable && (
          <form
            action={formAction}
            className="flex flex-col gap-2 tablet:flex-row"
          >
            <input
              type="hidden"
              name="role"
              value={role}
            />

            <input
              type="hidden"
              name="permissionKey"
              value={permission.permissionKey}
            />

            <Button
              type="submit"
              name="operation"
              value={
                permission.isGranted
                  ? "REVOKE"
                  : "GRANT"
              }
              variant={
                permission.isGranted
                  ? "danger"
                  : "primary"
              }
              disabled={isPending}
            >
              {isPending
                ? "Saving..."
                : permission.isGranted
                  ? "Revoke"
                  : "Grant"}
            </Button>

            {permission.override !== null && (
              <Button
                type="submit"
                name="operation"
                value="RESTORE_DEFAULT"
                variant="secondary"
                disabled={isPending}
              >
                Restore Default
              </Button>
            )}

          </form>
        )}

      </div>

      {state.message && (
        <div
          role="status"
          className={`rounded-lg border p-3 text-sm ${
            state.success
              ? "border-green-200 bg-green-50 text-green-700"
              : "border-red-200 bg-red-50 text-red-700"
          }`}
        >
          <p>{state.message}</p>

          {state.errors &&
            Object.entries(state.errors).map(
              ([field, errors]) => (
                <div key={field}>
                  {errors.map((error, index) => (
                    <p key={index}>{error}</p>
                  ))}
                </div>
              )
            )}
        </div>
      )}

    </div>
  );
}

/* ========================================
   MAIN COMPONENT
======================================== */

export default function PermissionManagement({
  matrix,
}: PermissionManagementProps) {
  const [selectedRole, setSelectedRole] =
    useState<Role>(Role.PROJECT_MANAGER);

  const selectedGroup = matrix.find(
    (group) => group.role === selectedRole
  );

  const permissions =
    selectedGroup?.permissions ?? [];

  const grantedCount = permissions.filter(
    (permission) => permission.isGranted
  ).length;

  const configurableCount = permissions.filter(
    (permission) => permission.isConfigurable
  ).length;

  const overrideCount = permissions.filter(
    (permission) => permission.override !== null
  ).length;

  const workspacePermissions =
    permissions.filter(
      (permission) =>
        permission.permissionKey ===
        Permission.DASHBOARD_VIEW
    );

  const administrationPermissions =
    permissions.filter(
      (permission) =>
        permission.permissionKey !==
        Permission.DASHBOARD_VIEW &&
        permission.isProtected
    );

  const operationalPermissions =
    permissions.filter(
      (permission) =>
        permission.permissionKey !==
        Permission.DASHBOARD_VIEW &&
        !permission.isProtected
    );

  const groups = [
    {
      title: "Workspace Permissions",
      description:
        "Basic access to the application workspace.",
      permissions: workspacePermissions,
    },
    {
      title: "Administration Permissions",
      description:
        "Protected system administration operations.",
      permissions: administrationPermissions,
    },
    {
      title: "Operational Permissions",
      description:
        "Configurable permissions for project modules.",
      permissions: operationalPermissions,
    },
  ];

  return (
    <div className="space-y-6">

      {/* ROLE SELECTION */}

      <section className="app-card p-5 tablet:p-6">

        <h2 className="app-section-title">
          Select System Role
        </h2>

        <p className="mt-2 text-sm text-muted">
          Select a role to review its effective
          permissions and security restrictions.
        </p>

        <div className="mt-5 max-w-xl">

          <label
            htmlFor="permission-role"
            className="app-label"
          >
            System Role
          </label>

          <select
            id="permission-role"
            className="app-input mt-2 w-full"
            value={selectedRole}
            onChange={(event) =>
              setSelectedRole(
                event.target.value as Role
              )
            }
          >
            {matrix.map((group) => (
              <option
                key={group.role}
                value={group.role}
              >
                {roleLabels[group.role]}
              </option>
            ))}
          </select>

        </div>

        <div className="mt-5 rounded-lg border border-border bg-background p-4 text-sm text-muted">

          {selectedRole === Role.SYSTEM_ADMIN
            ? "System Administrators automatically receive all registered permissions. Their permissions cannot be revoked."
            : "Permissions can only be modified within the selected role's authorized security boundaries."}

        </div>

      </section>

      {/* PERMISSION STATISTICS */}

      <section className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">

        {[
          {
            label: "Total Permissions",
            value: permissions.length,
          },
          {
            label: "Granted Permissions",
            value: grantedCount,
          },
          {
            label: "Configurable Permissions",
            value: configurableCount,
          },
          {
            label: "Custom Overrides",
            value: overrideCount,
          },
        ].map((statistic) => (
          <div
            key={statistic.label}
            className="app-card p-5"
          >
            <p className="text-sm text-muted">
              {statistic.label}
            </p>

            <p className="mt-3 text-3xl font-semibold text-foreground">
              {statistic.value}
            </p>
          </div>
        ))}

      </section>

      {/* PERMISSION GROUPS */}

      {groups.map((group) => (
        <section
          key={group.title}
          className="app-card overflow-hidden"
        >

          <div className="border-b border-border p-5">

            <h2 className="app-section-title">
              {group.title}
            </h2>

            <p className="mt-2 text-sm text-muted">
              {group.description}
            </p>

          </div>

          {group.permissions.length === 0 ? (
            <div className="p-5 text-sm text-muted">
              Operational permissions will become
              available as additional modules
              are implemented.
            </div>
          ) : (
            group.permissions.map(
              (permission) => (
                <PermissionRow
                  key={`${selectedRole}:${permission.permissionKey}`}
                  role={selectedRole}
                  permission={permission}
                />
              )
            )
          )}

        </section>
      ))}

    </div>
  );
}