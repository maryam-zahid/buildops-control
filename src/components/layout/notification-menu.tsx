"use client";

import {
  useEffect,
  useId,
  useRef,
  useState,
} from "react";

import Link from "next/link";
import { Bell } from "lucide-react";


import DemoBadge from "@/components/demo/demo-badge";
import { formatNotificationTime } from "@/components/notifications/notification-format";
import { useNotifications } from "@/components/notifications/notification-provider";

type NotificationMenuProps = {
  // False when the role does not have NOTIFICATION_VIEW.
  enabled: boolean;
};

export default function NotificationMenu({ enabled }: NotificationMenuProps) {
  const [isOpen, setIsOpen] = useState(false);

  // Demo notifications until the Notification model exists.
  const { items, unread, markRead } = useNotifications();
  const latest = items.slice(0, 3);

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
        aria-label={unread > 0 ? `Notifications, ${unread} unread` : "Notifications"}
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

        {unread > 0 && (
          <span
            aria-hidden="true"
            className="absolute right-1.5 top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold text-primary-foreground"
          >
            {unread}
          </span>
        )}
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
          <div className="flex items-center justify-between border-b border-border px-4 py-4">
            <h2 className="font-semibold text-foreground">
              Notifications
              {enabled && <DemoBadge />}
            </h2>
            {unread > 0 && (
              <span className="text-xs text-muted">{unread} unread</span>
            )}
          </div>

          {latest.length === 0 ? (
            <div className="space-y-2 px-5 py-8 text-center">
              <p className="text-sm font-medium">No notifications</p>
              <p className="app-description">
                Project updates, approvals and important alerts will appear here.
              </p>
            </div>
          ) : (
            <ul className="divide-y divide-border">
              {latest.map((item) => (
                <li key={item.id}>
                  <Link
                    href={item.href}
                    onClick={() => {
                      markRead(item.id);
                      setIsOpen(false);
                    }}
                    className="block px-4 py-3 hover:bg-surface-hover"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className={`text-sm ${item.read ? "font-medium" : "font-semibold"} text-foreground`}>
                        {item.title}
                      </span>
                      <span className="shrink-0 text-xs text-muted">
                        {formatNotificationTime(item.createdAt)}
                      </span>
                    </span>
                    <span className="mt-1 block break-words text-xs text-muted">{item.body}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}

          {enabled && (
            <div className="border-t border-border p-2">
              <Link
                href="/dashboard/notifications"
                onClick={() => setIsOpen(false)}
                className="flex min-h-11 items-center justify-center rounded-lg text-sm font-semibold text-primary-text hover:bg-surface-hover"
              >
                View all notifications
              </Link>
            </div>
          )}
        </section>
      )}
    </div>
  );
}