import Link from "next/link";
import { Suspense } from "react";

import SidebarNavigation from "@/components/layout/sidebar-navigation";

import type { Permission } from "@/constants/permissions";
type DashboardSidebarProps = {
  permissions: readonly Permission[];
};

export default function DashboardSidebar({
  permissions,
}: DashboardSidebarProps) {
  return (
    <aside
      className="
        navigation-theme
        sticky top-0
        hidden h-dvh
        shrink-0 flex-col
        border-r border-border
        bg-surface
        desktop:flex desktop:w-[240px]
        wide:w-[280px]
      "
    >
      {/* Application branding */}

      <div
        className="
          flex h-16 shrink-0
          items-center
          border-b border-border
          px-5 wide:px-6
        "
      >
        <Link
          href="/dashboard"
          className="block min-w-0"
        >
          <p className="whitespace-nowrap text-lg font-bold leading-tight text-primary wide:text-xl">
            BuildOps Control
          </p>

          <p className="mt-1 text-xs text-muted">
            Management Workspace
          </p>
        </Link>
      </div>

      {/* Navigation */}

      <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6 wide:px-4">
        <Suspense
          fallback={
            <p className="px-3 text-sm text-muted">
              Loading navigation...
            </p>
          }
        >
<SidebarNavigation permissions={permissions} />
        </Suspense>
      </div>

      {/* Sidebar footer */}

      <div className="border-t border-border px-5 py-4 wide:px-6">
        <p className="text-xs text-muted">
          BuildOps Control
        </p>

        <p className="mt-1 text-xs text-muted">
          Management System
        </p>
      </div>
    </aside>
  );
}