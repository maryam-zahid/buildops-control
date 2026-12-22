"use client";

import {
  createContext,
  useContext,
  useState,
  type ReactNode,
} from "react";

import type { NotificationItem } from "@/types/notification.types";

type NotificationContextValue = {
  items: NotificationItem[];
  unread: number;
  markRead: (id: string) => void;
  markAllRead: () => void;
};

const NotificationContext =
  createContext<NotificationContextValue | null>(null);

export default function NotificationProvider({
  initialItems,
  children,
}: {
  initialItems: NotificationItem[];
  children: ReactNode;
}) {
  const [items, setItems] = useState(initialItems);

  const unread = items.filter((item) => !item.read).length;

  function markRead(id: string) {
    setItems((current) =>
      current.map((item) =>
        item.id === id ? { ...item, read: true } : item
      )
    );
  }

  function markAllRead() {
    setItems((current) =>
      current.map((item) => ({ ...item, read: true }))
    );
  }

  return (
    <NotificationContext.Provider
      value={{ items, unread, markRead, markAllRead }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  const context = useContext(NotificationContext);

  if (!context) {
    throw new Error(
      "useNotifications must be used within NotificationProvider."
    );
  }

  return context;
}