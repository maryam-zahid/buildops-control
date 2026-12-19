import type { ReactNode } from "react";

import DashboardSidebar from "@/components/layout/dashboard-sidebar";

import DashboardNavbar from "@/components/layout/dashboard-navbar";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

import type {
  Permission,
} from "@/constants/permissions";

type DashboardShellProps = {
  user: DashboardUser;
  permissions: readonly Permission[];
  children: ReactNode;
};

export default function DashboardShell({
  user,
  permissions,
  children,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-dvh w-full bg-background">

      {/* Desktop sidebar */}

      <DashboardSidebar
  permissions={permissions}
/>
      {/* Main workspace */}

      <div className="flex min-w-0 flex-1 flex-col">

        {/* Shared navbar */}

        <DashboardNavbar
          user={user}
          permissions={permissions}
        />

        {/* Page content */}

        <div className="min-w-0 flex-1">
          {children}
        </div>

      </div>
    </div>
  );
}