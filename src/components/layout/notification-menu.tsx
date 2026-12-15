"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import { Bell } from "lucide-react";

export default function NotificationMenu() {
  const [isOpen, setIsOpen] = useState(false);

  const containerRef =
    useRef<HTMLDivElement>(null);

  const panelId = useId();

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

  return (
    <div
      ref={containerRef}
      className="relative shrink-0"
    >
      {/* Borderless notification button */}

      <button
        type="button"
        aria-label="Notifications"
        aria-expanded={isOpen}
        aria-controls={
          isOpen ? panelId : undefined
        }
        title="Notifications"
        onClick={() =>
          setIsOpen((current) => !current)
        }
        className="
          flex h-11 w-11
          items-center justify-center
          rounded-lg
          border-0 bg-transparent
          text-slate-300
          transition-colors
          hover:bg-surface-hover
          hover:text-primary
        "
      >
        <Bell
          size={22}
          strokeWidth={1.8}
          aria-hidden="true"
        />
      </button>

      {/* Notification dropdown */}

      {isOpen && (
        <section
          id={panelId}
          aria-label="Notification panel"
          className="
            absolute right-0 top-full
            z-50 mt-3
            w-[260px] max-w-[calc(100vw-5rem)]
            rounded-xl border border-border
            bg-surface shadow-xl
            tablet:w-[320px]
          "
        >
          <div className="border-b border-border px-4 py-4">
            <h2 className="font-semibold text-foreground">
              Notifications
            </h2>
          </div>

          <div className="space-y-2 px-5 py-8 text-center">
            <p className="text-sm font-medium">
              Notifications coming soon
            </p>

            <p className="app-description">
              Project updates, approvals and
              important alerts will appear here
              when notifications are available.
            </p>
          </div>
        </section>
      )}
    </div>
  );
}