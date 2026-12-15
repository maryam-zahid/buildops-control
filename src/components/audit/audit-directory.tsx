"use client";

import {
  useMemo,
  useState,
} from "react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import AuditDetails from "@/components/audit/audit-details";
import {
  getAuditActionLabel,
  getAuditActionColor,
} from "@/constants/audit";

import { roleLabels } from "@/constants/roles";

import type {
  AuditLogItem,
} from "@/types/audit.types";

type AuditDirectoryProps = {
  logs: AuditLogItem[];
};

const dateFormatter = new Intl.DateTimeFormat(
  "en-GB",
  {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Asia/Karachi",
  }
);

function formatDate(value: string) {
  return dateFormatter.format(
    new Date(value)
  );
}


export default function AuditDirectory({
  logs,
}: AuditDirectoryProps) {
  const [search, setSearch] =
    useState("");

  const [actionFilter, setActionFilter] =
    useState("ALL");

  const [entityFilter, setEntityFilter] =
    useState("ALL");

  const actionOptions = useMemo(
    () =>
      Array.from(
        new Set(
          logs.map((log) => log.action)
        )
      ).sort(),
    [logs]
  );

  const entityOptions = useMemo(
    () =>
      Array.from(
        new Set(
          logs.map((log) => log.entityType)
        )
      ).sort(),
    [logs]
  );

  const filteredLogs = useMemo(() => {
    const query =
      search.trim().toLowerCase();

    return logs.filter((log) => {
      const searchableText = [
        log.description,
        log.action,
        getAuditActionLabel(log.action),
        log.entityType,
        log.entityId ?? "",
        log.actor.firstName,
        log.actor.lastName,
        `${log.actor.firstName} ${log.actor.lastName}`,
        log.actor.email,
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        query === "" ||
        searchableText.includes(query);

      const matchesAction =
        actionFilter === "ALL" ||
        log.action === actionFilter;

      const matchesEntity =
        entityFilter === "ALL" ||
        log.entityType === entityFilter;

      return (
        matchesSearch &&
        matchesAction &&
        matchesEntity
      );
    });
  }, [
    logs,
    search,
    actionFilter,
    entityFilter,
  ]);

  const hasFilters =
    search !== "" ||
    actionFilter !== "ALL" ||
    entityFilter !== "ALL";

  function resetFilters() {
    setSearch("");
    setActionFilter("ALL");
    setEntityFilter("ALL");
  }

  return (
    <div className="min-w-0 space-y-5">

      {/* Search and filters */}

      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="app-section-title">
            Search and Filter
          </h2>

          <p className="app-description">
            Find activities by actor,
            description, action or entity.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">
          <div className="min-w-0 space-y-2 tablet:col-span-2">
            <label
              htmlFor="audit-search"
              className="app-label"
            >
              Search Activities
            </label>

            <input
              id="audit-search"
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search activities..."
              className="app-input"
            />
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="audit-action"
              className="app-label"
            >
              Action
            </label>

            <select
              id="audit-action"
              value={actionFilter}
              onChange={(event) =>
                setActionFilter(
                  event.target.value
                )
              }
              className="app-input"
            >
              <option value="ALL">
                All Actions
              </option>

              {actionOptions.map((action) => (
                <option
                  key={action}
                  value={action}
                >
                  {getAuditActionLabel(action)}
                </option>
              ))}
            </select>
          </div>

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="audit-entity"
              className="app-label"
            >
              Entity Type
            </label>

            <select
              id="audit-entity"
              value={entityFilter}
              onChange={(event) =>
                setEntityFilter(
                  event.target.value
                )
              }
              className="app-input"
            >
              <option value="ALL">
                All Entities
              </option>

              {entityOptions.map((entity) => (
                <option
                  key={entity}
                  value={entity}
                >
                  {entity}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p
            aria-live="polite"
            className="app-description"
          >
            Showing {filteredLogs.length} of{" "}
            {logs.length} loaded activities
          </p>

          <Button
            variant="secondary"
            disabled={!hasFilters}
            onClick={resetFilters}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {/* Empty state */}

      {filteredLogs.length === 0 ? (
        <Card className="space-y-3 text-center">
          <h2 className="app-section-title">
            {logs.length === 0
              ? "No activities recorded"
              : "No matching activities"}
          </h2>

          <p className="app-description">
            {logs.length === 0
              ? "Recorded system activities will appear here."
              : "Try changing your search or filters."}
          </p>
        </Card>
      ) : (
        <>
          {/* Mobile and tablet cards */}

          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filteredLogs.map((log) => (
              <Card
                key={log.id}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <h3
                    className={`font-semibold ${getAuditActionColor(log.action)}`}
                  >
                    {getAuditActionLabel(
                      log.action
                    )}
                  </h3>

                  <p className="app-description">
                    {log.description}
                  </p>
                </div>

                <dl className="space-y-3">
                  <div>
                    <dt className="app-label">
                      Performed By
                    </dt>

                    <dd className="text-sm">
                      {log.actor.firstName}{" "}
                      {log.actor.lastName}
                    </dd>

                    <dd className="app-description">
                      {roleLabels[log.actor.role]}
                    </dd>
                  </div>

                  <div>
                    <dt className="app-label">
                      Date and Time
                    </dt>

                    <dd className="text-sm">
                      {formatDate(log.createdAt)}
                    </dd>
                  </div>
                </dl>

                <div className="border-t border-border pt-4">
<AuditDetails log={log} />
                </div>
              </Card>
            ))}
          </div>

          {/* Desktop and wide-screen table */}

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col">
                      Action
                    </th>

                    <th scope="col">
                      Description
                    </th>

                    <th scope="col">
                      Performed By
                    </th>

                    <th scope="col">
                      Date and Time
                    </th>

                    <th scope="col">
                      Details
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {filteredLogs.map((log) => (
                    <tr
                      key={log.id}
                      className="border-b border-border align-top last:border-b-0"
                    >
                      <td>
                        <span
                          className={`font-medium ${getAuditActionColor(log.action)}`}
                        >
                          {getAuditActionLabel(
                            log.action
                          )}
                        </span>
                      </td>

                      <td className="max-w-sm break-words">
                        {log.description}
                      </td>

                      <td>
                        <p className="font-medium">
                          {log.actor.firstName}{" "}
                          {log.actor.lastName}
                        </p>

                        <p className="mt-1 text-xs text-muted">
                          {roleLabels[log.actor.role]}
                        </p>
                      </td>

                      <td className="whitespace-nowrap">
                        {formatDate(log.createdAt)}
                      </td>

                      <td>
                        <AuditDetails log={log} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}