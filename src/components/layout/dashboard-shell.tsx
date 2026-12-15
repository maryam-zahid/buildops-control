import type { ReactNode } from "react";

import DashboardSidebar from "@/components/layout/dashboard-sidebar";
import DashboardNavbar from "@/components/layout/dashboard-navbar";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

type DashboardShellProps = {
  user: DashboardUser;
  children: ReactNode;
};

export default function DashboardShell({
  user,
  children,
}: DashboardShellProps) {
  return (
    <div className="flex min-h-dvh w-full bg-background">

      {/* Desktop sidebar */}

      <DashboardSidebar role={user.role} />

      {/* Main workspace */}

      <div className="flex min-w-0 flex-1 flex-col">

        {/* Shared navbar */}

        <DashboardNavbar user={user} />

        {/* Page content */}

        <div className="min-w-0 flex-1">
          {children}
        </div>

      </div>
    </div>
  );
}