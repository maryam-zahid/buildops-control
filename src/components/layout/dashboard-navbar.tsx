"use client";

import {
  Suspense,
  useId,
  useRef,
} from "react";

import Link from "next/link";

import { Menu, X } from "lucide-react";

import SidebarNavigation from "@/components/layout/sidebar-navigation";

import type { Role } from "@/generated/prisma/enums";

type MobileNavigationProps = {
  role: Role;
};

export default function MobileNavigation({
  role,
}: MobileNavigationProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const titleId = useId();

  function openMenu() {
    dialogRef.current?.showModal();
  }

  function closeMenu() {
    dialogRef.current?.close();
  }

  return (
    <div className="shrink-0 desktop:hidden">
      {/* Hamburger menu button */}

      <button
        type="button"
        aria-label="Open navigation menu"
        aria-haspopup="dialog"
        title="Open menu"
        onClick={openMenu}
        className="
          flex h-11 w-11
          shrink-0 items-center justify-center
          rounded-lg
          border-0
          bg-primary
          text-slate-950
          transition-colors
          hover:bg-primary-hover
        "
      >
        <Menu
          size={24}
          strokeWidth={2}
          aria-hidden="true"
        />
      </button>

      {/* Navigation drawer */}

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        onClick={(event) => {
          if (
            event.target === event.currentTarget
          ) {
            closeMenu();
          }
        }}
        className="
          fixed inset-0
          m-0
          h-dvh max-h-none
          w-[280px]
          max-w-[85vw]
          overflow-hidden
          border-0 border-r border-border
          bg-surface p-0
          text-foreground
          backdrop:bg-black/60
        "
      >
        <div className="flex h-full flex-col">
          {/* Drawer header */}

          <div
            className="
              flex h-16 shrink-0
              items-center justify-between
              gap-3
              border-b border-border
              px-4
            "
          >
            <div className="min-w-0">
              <Link
                href="/dashboard"
                onClick={closeMenu}
                id={titleId}
                className="text-lg font-bold text-primary"
              >
                BuildOps Control
              </Link>

              <p className="mt-1 text-xs text-muted">
                Management Workspace
              </p>
            </div>

            {/* Close drawer button */}

            <button
              type="button"
              aria-label="Close navigation menu"
              title="Close menu"
              onClick={closeMenu}
              className="
                flex h-10 w-10
                shrink-0
                items-center justify-center
                rounded-lg
                bg-primary
                text-slate-950
                transition-colors
                hover:bg-primary-hover
              "
            >
              <X
                size={22}
                strokeWidth={2}
                aria-hidden="true"
              />
            </button>
          </div>

          {/* Navigation links */}

          <div className="min-h-0 flex-1 overflow-y-auto px-3 py-6">
            <Suspense
              fallback={
                <p className="px-3 text-sm text-muted">
                  Loading navigation...
                </p>
              }
            >
              <SidebarNavigation
                role={role}
                onNavigate={closeMenu}
              />
            </Suspense>
          </div>

          {/* Drawer footer */}

          <div className="border-t border-border p-5">
            <p className="text-xs text-muted">
              BuildOps Control
            </p>
          </div>
        </div>
      </dialog>
    </div>
  );
}