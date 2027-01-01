import { Role } from "@/generated/prisma/enums";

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

    {
      label: "Notifications",
      href: "/dashboard/notifications",
      permission: Permission.NOTIFICATION_VIEW,
    },
    {
      label: "Approvals",
      href: "/dashboard/approvals",
      permission: Permission.APPROVAL_VIEW,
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

    {
      label: "Project Access",
      href: "/dashboard/admin/projects",
      permission: Permission.PROJECT_MEMBER_MANAGE,
    },
  ],
};

/* ========================================
   PROJECT NAVIGATION
======================================== */

const projectNavigation: NavigationGroup = {
  title: "Projects",

  items: [
    {
      label: "Projects",
      href: "/dashboard/projects",
      permission: Permission.PROJECT_VIEW,
    },
  ],
};

/* ========================================
   PROCUREMENT NAVIGATION (demo data)
======================================== */

const procurementNavigation: NavigationGroup = {
  title: "Procurement",

  items: [
    {
      label: "Stock",
      href: "/dashboard/procurement/stock",
      permission: Permission.PROCUREMENT_VIEW,
    },

    {
      label: "Material Requests",
      href: "/dashboard/procurement/material-requests",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Purchase Orders",
      href: "/dashboard/procurement/purchase-orders",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Goods Receipts",
      href: "/dashboard/procurement/goods-receipts",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Materials",
      href: "/dashboard/procurement/materials",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Suppliers",
      href: "/dashboard/procurement/suppliers",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Rate Log",
      href: "/dashboard/procurement/rates",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Equipment",
      href: "/dashboard/procurement/equipment",
      permission: Permission.PROCUREMENT_VIEW,
    },
  ],
};

/* ========================================
   FINANCE NAVIGATION (demo data)
======================================== */

const financeNavigation: NavigationGroup = {
  title: "Finance",
  items: [
    {
      label: "Supplier Invoices",
      href: "/dashboard/finance/supplier-invoices",
      permission: Permission.PROCUREMENT_VIEW,
    },
    {
      label: "Payments",
      href: "/dashboard/finance/payments",
      permission: Permission.PROCUREMENT_VIEW,
    },
  ],
};

/* ========================================
   SITE WORK NAVIGATION
======================================== */

const siteNavigation: NavigationGroup = {
  title: "Site Work",

  items: [
    {
      label: "My Tasks",
      href: "/dashboard/site/my-tasks",
      permission: Permission.PROGRESS_SUBMIT,
    },

    {
      label: "My Submissions",
      href: "/dashboard/site/submissions",
      permission: Permission.PROGRESS_SUBMIT,
    },

    {
      label: "Supervised Tasks",
      href: "/dashboard/site/tasks",
      permission: Permission.PROGRESS_VERIFY,
    },

    {
      label: "Verification Queue",
      href: "/dashboard/site/verification",
      permission: Permission.PROGRESS_VERIFY,
    },

    {
      label: "Daily Site Reports",
      href: "/dashboard/site/daily-reports",
      permission: Permission.DAILY_REPORT_MANAGE,
    },

    {
      label: "Issue Reports",
      href: "/dashboard/site/issues",
      permission: Permission.SITE_ISSUE_REPORT,
    },
  ],
};

/* ========================================
   ALL NAVIGATION GROUPS
======================================== */

const navigationGroups: NavigationGroup[] = [
  workspaceNavigation,
  projectNavigation,
  procurementNavigation,
  financeNavigation,
  siteNavigation,
  administrationNavigation,
];

/* ========================================
   OPERATIONAL NAVIGATION
   The administrator keeps every permission key for oversight,
   but does not perform site work, so personal task, submission,
   verification and daily-report pages are not shown in the
   sidebar, mobile drawer or global search. Site records are
   monitored from each project's workspace instead.
======================================== */

const operationalPermissions: readonly Permission[] = [
  Permission.PROGRESS_SUBMIT,
  Permission.PROGRESS_VERIFY,
  Permission.DAILY_REPORT_MANAGE,
  Permission.SITE_ISSUE_REPORT,
  Permission.INSPECTION_RECORD,
];

export function getNavigationPermissions(
  role: Role,
  permissions: readonly Permission[]
): Permission[] {
  if (role !== Role.SYSTEM_ADMIN) {
    return [...permissions];
  }

  return permissions.filter(
    (permission) => !operationalPermissions.includes(permission)
  );
}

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
