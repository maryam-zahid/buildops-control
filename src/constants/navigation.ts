import { Role } from "@/generated/prisma/enums";

export type NavigationItem = {
  label: string;
  href: string;
  exact?: boolean;
};

export type NavigationGroup = {
  title: string;
  items: NavigationItem[];
};

const workspaceNavigation: NavigationGroup = {
  title: "Workspace",
  items: [
    {
      label: "Dashboard",
      href: "/dashboard",
      exact: true,
    },
  ],
};

const administrationNavigation: NavigationGroup = {
  title: "Administration",
  items: [
    {
      label: "Administration",
      href: "/dashboard/admin",
      exact: true,
    },
    {
      label: "User Management",
      href: "/dashboard/admin/users",
    },
    {
      label: "Audit Logs",
      href: "/dashboard/admin/audit-logs",
    },
  ],
};

export function getNavigationByRole(
  role: Role
): NavigationGroup[] {
  switch (role) {
    case Role.SYSTEM_ADMIN:
      return [
        workspaceNavigation,
        administrationNavigation,
      ];

    case Role.PROJECT_MANAGER:
    case Role.SITE_SUPERVISOR:
    case Role.WORKER:
    case Role.PROCUREMENT_OFFICER:
    case Role.ARCHITECT:
    case Role.CLIENT:
      return [workspaceNavigation];

    default:
      return [];
  }
}