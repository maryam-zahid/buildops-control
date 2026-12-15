"use client";

import {
  Suspense,
  useId,
  useRef,
} from "react";
import { X } from "lucide-react";
import Link from "next/link";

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
      {/* Menu button */}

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
  <span
    aria-hidden="true"
    className="flex flex-col items-center gap-[5px]"
  >
    <span className="block h-[2.5px] w-[22px] rounded-full bg-slate-950" />

    <span className="block h-[2.5px] w-[22px] rounded-full bg-slate-950" />

    <span className="block h-[2.5px] w-[22px] rounded-full bg-slate-950" />
  </span>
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

          <div className="space-y-4 border-b border-border p-5">
            <div>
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

            <button
              type="button"
              onClick={closeMenu}
              className="
                min-h-11 w-full
                rounded-lg
                border border-primary
                px-4 py-2
                text-sm font-medium
                text-primary
                hover:bg-primary/10
              "
            >
              Close Menu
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