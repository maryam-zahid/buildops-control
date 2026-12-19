import { Permission } from "@/constants/permissions";

export type NavigationItem = {
  label: string;
  href: string;
  exact?: boolean;
  permission: Permission;
};

export type NavigationGroup = {
  title: string;
  items: NavigationItem[];
};

/* ========================================
   WORKSPACE NAVIGATION
======================================== */

const workspaceNavigation: NavigationGroup = {
  title: "Workspace",

  items: [
    {
      label: "Dashboard",
      href: "/dashboard",
      exact: true,
      permission: Permission.DASHBOARD_VIEW,
    },
  ],
};

/* ========================================
   ADMINISTRATION NAVIGATION
======================================== */

const administrationNavigation: NavigationGroup = {
  title: "Administration",

  items: [
    {
      label: "Administration",
      href: "/dashboard/admin",
      exact: true,
      permission: Permission.ADMINISTRATION_VIEW,
    },

    {
      label: "User Management",
      href: "/dashboard/admin/users",
      permission: Permission.USER_VIEW,
    },

    {
      label: "Audit Logs",
      href: "/dashboard/admin/audit-logs",
      permission: Permission.AUDIT_VIEW,
    },

    {
      label: "Permission Management",
      href: "/dashboard/admin/permissions",
      permission: Permission.PERMISSION_VIEW,
    },
  ],
};

/* ========================================
   ALL NAVIGATION GROUPS
======================================== */

const navigationGroups: NavigationGroup[] = [
  workspaceNavigation,
  administrationNavigation,
];

/* ========================================
   EFFECTIVE PERMISSION NAVIGATION
======================================== */

export function getNavigationByPermissions(
  permissions: readonly Permission[]
): NavigationGroup[] {
  const allowedPermissions = new Set(permissions);

  return navigationGroups
    .map((group) => ({
      ...group,

      items: group.items.filter((item) =>
        allowedPermissions.has(item.permission)
      ),
    }))

    .filter((group) => group.items.length > 0);
}
