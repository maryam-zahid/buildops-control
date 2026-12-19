"use client";

import {
  useId,
  useState,
} from "react";

import Link from "next/link";

import { Search } from "lucide-react";

import {
  getNavigationByPermissions,
} from "@/constants/navigation";

import type {
  Permission,
} from "@/constants/permissions";

type GlobalSearchProps = {
  permissions: readonly Permission[];
};

export default function GlobalSearch({
  permissions,
}: GlobalSearchProps) {
  const [query, setQuery] = useState("");
  const [isOpen, setIsOpen] = useState(false);

  const searchId = useId();

  const normalizedQuery =
    query.trim().toLowerCase();

  const navigationItems =
  getNavigationByPermissions(permissions).flatMap(
    (group) => group.items
  );

  const results = normalizedQuery
    ? navigationItems.filter((item) =>
        item.label
          .toLowerCase()
          .includes(normalizedQuery)
      )
    : [];

  function closeSearch() {
    setQuery("");
    setIsOpen(false);
  }

  return (
    <div
      className="
        relative w-full min-w-0
        desktop:max-w-[340px]
        wide:max-w-[400px]
      "
      onBlur={(event) => {
        if (
          !event.currentTarget.contains(
            event.relatedTarget
          )
        ) {
          setIsOpen(false);
        }
      }}
      onKeyDown={(event) => {
        if (event.key === "Escape") {
          setIsOpen(false);
        }
      }}
    >
      {/* Search field */}

      <div
        className="
          flex h-[38px] w-full
          items-center gap-2.5
          rounded-lg
          border border-border
          bg-background px-3
          transition-colors
          focus-within:border-primary
        "
      >
        <Search
          size={17}
          className="shrink-0 text-muted"
          aria-hidden="true"
        />

        <label
          htmlFor={searchId}
          className="sr-only"
        >
          Search workspace pages
        </label>

        <input
          id={searchId}
          type="search"
          value={query}
          placeholder="Search workspace..."
          autoComplete="off"
          onFocus={() => setIsOpen(true)}
          onChange={(event) => {
            setQuery(event.target.value);
            setIsOpen(true);
          }}
          className="
            h-full w-full min-w-0
            appearance-none
            border-0 bg-transparent
            p-0 text-sm text-foreground
            shadow-none outline-none
            placeholder:text-muted
            focus:outline-none
            focus-visible:outline-none
            focus:ring-0
          "
        />
      </div>

      {/* Search results */}

      {isOpen && normalizedQuery && (
        <div
          className="
            absolute left-0 right-0 top-full
            z-50 mt-2
            max-h-80 overflow-y-auto
            rounded-lg border border-border
            bg-surface p-2 shadow-lg
          "
        >
          <p className="px-3 py-2 text-xs font-semibold text-muted">
            Workspace Pages
          </p>

          {results.length > 0 ? (
            <ul className="space-y-1">
              {results.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    onClick={closeSearch}
                    className="
                      block rounded-md
                      px-3 py-2.5
                      text-sm text-foreground
                      hover:bg-surface-hover
                      hover:text-primary
                      focus-visible:bg-surface-hover
                    "
                  >
                    {item.label}
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p
              role="status"
              className="px-3 py-4 text-sm text-muted"
            >
              No matching pages found.
            </p>
          )}
        </div>
      )}
    </div>
  );
}