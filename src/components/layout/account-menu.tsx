"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { useClerk } from "@clerk/nextjs";

import { roleLabels } from "@/constants/roles";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

type AccountMenuProps = {
  user: DashboardUser;
};

export default function AccountMenu({
  user,
}: AccountMenuProps) {
  const { openUserProfile, signOut } = useClerk();

  const [isOpen, setIsOpen] = useState(false);
  const [isSigningOut, setIsSigningOut] =
    useState(false);

  const [error, setError] = useState("");

  const containerRef =
    useRef<HTMLDivElement>(null);

  const triggerRef =
    useRef<HTMLButtonElement>(null);

  const panelId = useId();

  const fullName =
    `${user.firstName} ${user.lastName}`.trim();

  const initials = (
    user.firstName.charAt(0) +
    user.lastName.charAt(0)
  ).toUpperCase();

  useEffect(() => {
    if (!isOpen) return;

    function handleOutsideClick(
      event: PointerEvent
    ) {
      if (
        event.target instanceof Node &&
        !containerRef.current?.contains(
          event.target
        )
      ) {
        setIsOpen(false);
      }
    }

    function handleEscape(
      event: KeyboardEvent
    ) {
      if (event.key === "Escape") {
        setIsOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener(
      "pointerdown",
      handleOutsideClick
    );

    document.addEventListener(
      "keydown",
      handleEscape
    );

    return () => {
      document.removeEventListener(
        "pointerdown",
        handleOutsideClick
      );

      document.removeEventListener(
        "keydown",
        handleEscape
      );
    };
  }, [isOpen]);

  function handleManageAccount() {
    setIsOpen(false);
    openUserProfile();
  }

  async function handleSignOut() {
    setIsSigningOut(true);
    setError("");

    try {
      await signOut({
        redirectUrl: "/sign-in",
      });
    } catch {
      setError(
        "Unable to sign out. Please try again."
      );
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
    >
      {/* Profile avatar */}

      <button
        ref={triggerRef}
        type="button"
        aria-label="Account options"
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? panelId : undefined
        }
        title="Account options"
        onClick={() =>
          setIsOpen((current) => !current)
        }
        className="
          flex h-11 w-11
          items-center justify-center
          rounded-full
          bg-transparent
        "
      >
        <span
          className="
            flex h-[38px] w-[38px]
            items-center justify-center
            rounded-full
            bg-primary
            text-sm font-semibold
            text-slate-950
            transition-colors
            hover:bg-primary-hover
          "
        >
          {initials || "U"}
        </span>
      </button>

      {/* Account dropdown */}

      {isOpen && (
        <section
          id={panelId}
          aria-label="Account information"
          className="
            absolute right-0 top-full
            z-50 mt-3
            w-[280px]
            max-w-[calc(100vw-2rem)]
            overflow-hidden
            rounded-xl
            border border-border
            bg-surface
            shadow-xl
          "
        >
          {/* User information */}

          <div className="space-y-3 border-b border-border p-4">
            <div className="flex items-center gap-3">
              <div
                className="
                  flex h-11 w-11 shrink-0
                  items-center justify-center
                  rounded-full
                  bg-primary
                  text-sm font-semibold
                  text-slate-950
                "
              >
                {initials || "U"}
              </div>

              <div className="min-w-0 space-y-1">
                <p className="break-words text-sm font-semibold">
                  {fullName}
                </p>

                <p className="break-words text-xs text-muted">
                  {roleLabels[user.role]}
                </p>
              </div>
            </div>

            <p className="break-all text-xs text-muted">
              {user.email}
            </p>
          </div>

          {/* Account actions */}

          <div className="space-y-1 p-2">
            <button
              type="button"
              onClick={handleManageAccount}
              className="
                min-h-11 w-full
                rounded-lg px-3 py-2.5
                text-left text-sm
                font-medium text-foreground
                transition-colors
                hover:bg-surface-hover
                hover:text-primary
              "
            >
              Manage Account
            </button>

            <button
              type="button"
              disabled={isSigningOut}
              onClick={handleSignOut}
              className="
                min-h-11 w-full
                rounded-lg px-3 py-2.5
                text-left text-sm
                font-medium text-danger
                transition-colors
                hover:bg-red-500/10
                disabled:cursor-not-allowed
                disabled:opacity-50
              "
            >
              {isSigningOut
                ? "Signing out..."
                : "Sign Out"}
            </button>

            {error && (
              <p
                role="alert"
                className="px-3 py-2 text-xs text-danger"
              >
                {error}
              </p>
            )}
          </div>
        </section>
      )}
    </div>
  );
}