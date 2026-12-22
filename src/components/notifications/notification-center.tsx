"use client";

import Link from "next/link";
import { useMemo, useState } from "react";

import Button from "@/components/ui/button";
import { useNotifications } from "@/components/notifications/notification-provider";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import FilterBar from "@/components/ui/filter-bar";

import { notificationTypeLabels } from "@/demo/notifications";
import { formatNotificationTime } from "@/components/notifications/notification-format";

import {
  notificationTypes,
  type NotificationType,
} from "@/types/notification.types";

/* E4 Notifications: filter, mark one or all as read (on screen only). */

export default function NotificationCenter() {
  const { items, unread, markRead, markAllRead } = useNotifications();
  const [typeFilter, setTypeFilter] = useState<NotificationType | "ALL">("ALL");
  const [readFilter, setReadFilter] = useState<"ALL" | "UNREAD" | "READ">("ALL");

  const filtered = useMemo(
    () =>
      items.filter(
        (item) =>
          (typeFilter === "ALL" || item.type === typeFilter) &&
          (readFilter === "ALL" || (readFilter === "UNREAD" ? !item.read : item.read))
      ),
    [items, typeFilter, readFilter]
  );



  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
        <p className="text-sm text-muted">
          {unread === 0 ? "You are all caught up." : `${unread} unread`}
        </p>
        <Button
          type="button"
          variant="secondary"
          disabled={unread === 0}
          onClick={markAllRead}
        >
          Mark All as Read
        </Button>
      </div>

      <FilterBar
        resultText={`Showing ${filtered.length} of ${items.length} notifications`}
        canReset={typeFilter !== "ALL" || readFilter !== "ALL"}
        onReset={() => {
          setTypeFilter("ALL");
          setReadFilter("ALL");
        }}
      >
        <div className="min-w-0 space-y-2">
          <label htmlFor="notification-type" className="app-label">
            Type
          </label>
          <select
            id="notification-type"
            value={typeFilter}
            onChange={(event) => setTypeFilter(event.target.value as NotificationType | "ALL")}
            className="app-input"
          >
            <option value="ALL">All types</option>
            {notificationTypes.map((type) => (
              <option key={type} value={type}>
                {notificationTypeLabels[type]}
              </option>
            ))}
          </select>
        </div>

        <div className="min-w-0 space-y-2">
          <label htmlFor="notification-read" className="app-label">
            Status
          </label>
          <select
            id="notification-read"
            value={readFilter}
            onChange={(event) => setReadFilter(event.target.value as "ALL" | "UNREAD" | "READ")}
            className="app-input"
          >
            <option value="ALL">All</option>
            <option value="UNREAD">Unread</option>
            <option value="READ">Read</option>
          </select>
        </div>
      </FilterBar>

      {filtered.length === 0 ? (
        <EmptyState
          title={items.length === 0 ? "No notifications" : "No matching notifications"}
          description={
            items.length === 0
              ? "Task, approval and cost alerts for your projects will appear here."
              : "Try another type or status."
          }
        />
      ) : (
        <Card className="p-0">
          <ul className="divide-y divide-border">
            {filtered.map((item) => (
              <li key={item.id} className={`flex gap-4 p-4 tablet:p-5 ${item.read ? "opacity-75" : ""}`}>
                <span
                  aria-hidden="true"
                  className={`mt-2 h-2 w-2 shrink-0 rounded-full ${item.read ? "bg-transparent" : "bg-primary-hover"}`}
                />
                <div className="min-w-0 flex-1 space-y-1">
                  <div className="flex flex-col gap-1 tablet:flex-row tablet:items-start tablet:justify-between">
                    <Link
                      href={item.href}
                      onClick={() => markRead(item.id)}
                      className="font-semibold text-foreground hover:text-primary-text"
                    >
                      {item.title}
                      {!item.read && <span className="sr-only"> (unread)</span>}
                    </Link>
                    <span className="shrink-0 text-xs text-muted">
                      {formatNotificationTime(item.createdAt)}
                    </span>
                  </div>
                  <p className="break-words text-sm">{item.body}</p>
                  <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center tablet:justify-between">
                    <p className="text-xs text-muted">{notificationTypeLabels[item.type]}</p>
                    {!item.read && (
                      <Button type="button" variant="primary" size="small" onClick={() => markRead(item.id)}>
                        Mark as read
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      )}
    </div>
  );
}
