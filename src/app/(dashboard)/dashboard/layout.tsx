import {
  Suspense,
  type ReactNode,
} from "react";

import { requirePageUser } from "@/lib/auth";
import {
  getEffectivePermissions,
} from "@/lib/permission-resolver";
import { getNavigationPermissions } from "@/constants/navigation";
import DashboardShell from "@/components/layout/dashboard-shell";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

type DashboardLayoutProps = {
  children: ReactNode;
};

async function ProtectedDashboard({
  children,
}: DashboardLayoutProps) {
  // Verify authentication and active account

  const user = await requirePageUser();
  const permissions = await getEffectivePermissions(
  user.role
);

  // Only pass required information

  const dashboardUser: DashboardUser = {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  };

  return (
    <DashboardShell
  user={dashboardUser}
  permissions={getNavigationPermissions(user.role, permissions)}
>
  {children}
</DashboardShell>
  );
}

function DashboardLayoutLoading() {
  return (
    <div className="flex min-h-dvh items-center justify-center bg-background px-4">
      <div
        role="status"
        className="flex items-center gap-3"
      >
        <div
          aria-hidden="true"
          className="
            h-5 w-5 animate-spin
            rounded-full
            border-2 border-primary
            border-t-transparent
          "
        />

        <p className="text-sm text-muted">
          Loading your workspace...
        </p>
      </div>
    </div>
  );
}

export default function DashboardLayout({
  children,
}: DashboardLayoutProps) {
  return (
    <Suspense
      fallback={<DashboardLayoutLoading />}
    >
      <ProtectedDashboard>
        {children}
      </ProtectedDashboard>
    </Suspense>
  );
}