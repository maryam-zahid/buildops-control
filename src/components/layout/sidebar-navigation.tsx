"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

import {
  getNavigationByPermissions,
} from "@/constants/navigation";

import type {
  Permission,
} from "@/constants/permissions";

type SidebarNavigationProps = {
  permissions: readonly Permission[];
  onNavigate?: () => void;
};

export default function SidebarNavigation({
  permissions,
  onNavigate,
}: SidebarNavigationProps) {
  const pathname = usePathname();

  const groups = getNavigationByPermissions(
    permissions
  );

  return (
    <nav
      aria-label="Dashboard navigation"
      className="min-w-0 space-y-6"
    >
      {groups.map((group) => (
        <div
          key={group.title}
          className="space-y-2"
        >
          <p className="px-3 text-xs font-semibold uppercase tracking-wider text-muted">
            {group.title}
          </p>

          <ul className="space-y-1">
            {group.items.map((item) => {
              const isActive = item.exact
                ? pathname === item.href
                : pathname === item.href ||
                  pathname.startsWith(
                    `${item.href}/`
                  );

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={onNavigate}
                    aria-current={
                      isActive
                        ? "page"
                        : undefined
                    }
                    className={`
                      flex min-h-11 w-full
                      items-center rounded-lg
                      px-3 py-2.5
                      text-sm font-medium
                      transition-colors
                      ${
                        isActive
                          ? "bg-primary text-slate-950"
                          : "text-slate-300 hover:bg-surface-hover hover:text-primary"
                      }
                    `}
                  >
                    {item.label}
                  </Link>
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </nav>
  );
}