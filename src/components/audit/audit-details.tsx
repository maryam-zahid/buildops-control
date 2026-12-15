"use client";

import {
  useId,
  useRef,
} from "react";

import Button from "@/components/ui/button";

import {
  getAuditActionLabel,
  getAuditActionColor,
} from "@/constants/audit";

import { roleLabels } from "@/constants/roles";

import type { Role } from "@/generated/prisma/enums";

import type {
  AuditLogItem,
} from "@/types/audit.types";

type AuditDetailsProps = {
  log: AuditLogItem;
};

const dateFormatter = new Intl.DateTimeFormat(
  "en-GB",
  {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
    timeZone: "Asia/Karachi",
  }
);

// Convert database field names into readable labels

function formatFieldName(key: string) {
  const labels: Record<string, string> = {
    role: "Assigned Role",
    previousStatus: "Previous Status",
    newStatus: "New Status",
    isActive: "Account Status",
    firstName: "First Name",
    lastName: "Last Name",
    phoneNumber: "Phone Number",
    previousRole: "Previous Role",
    newRole: "New Role",
    oldRole: "Previous Role",
    oldStatus: "Previous Status",
    previousValues: "Previous Information",
    newValues: "Updated Information",
    changes: "Recorded Changes",
  };

  return (
    labels[key] ??
    key
      .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
      .replace(/_/g, " ")
      .replace(/^./, (letter) =>
        letter.toUpperCase()
      )
  );
}

// Convert technical values into readable values

function formatValue(
  key: string,
  value: unknown
): string {
  if (
    value === null ||
    value === undefined ||
    value === ""
  ) {
    return "Not provided";
  }

  if (typeof value === "boolean") {
    const isStatusField =
      [
        "previousStatus",
        "newStatus",
        "oldStatus",
        "isActive",
      ].includes(key);

    if (isStatusField) {
      return value ? "Active" : "Inactive";
    }

    return value ? "Yes" : "No";
  }

  if (typeof value === "string") {
    if (
      Object.prototype.hasOwnProperty.call(
        roleLabels,
        value
      )
    ) {
      return roleLabels[value as Role];
    }

    return value;
  }

  return String(value);
}

function getValueColor(
  key: string,
  value: unknown
) {
  const isStatusField = [
    "previousStatus",
    "newStatus",
    "oldStatus",
    "isActive",
  ].includes(key);

  if (
    isStatusField &&
    typeof value === "boolean"
  ) {
    return value
      ? "text-success"
      : "text-danger";
  }

  return "text-foreground";
}

// Avoid displaying common sensitive metadata fields

function isSensitiveField(key: string) {
  const normalized = key
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return [
    "password",
    "secret",
    "token",
    "apikey",
    "authorization",
    "credential",
    "cookie",
    "sessionid",
    "privatekey",
    "clerkid",
  ].some((word) =>
    normalized.includes(word)
  );
}

// Reusable information field

function DetailField({
  label,
  value,
  className = "text-foreground",
}: {
  label: string;
  value: string;
  className?: string;
}) {
  return (
    <div className="min-w-0 space-y-1">
      <dt className="text-sm text-muted">
        {label}
      </dt>

      <dd
        className={`break-words text-sm font-medium ${className}`}
      >
        {value}
      </dd>
    </div>
  );
}

// Display nested metadata without raw JSON

function MetadataFields({
  data,
}: {
  data: Record<string, unknown>;
}) {
  const entries = Object.entries(data).filter(
    ([key]) => !isSensitiveField(key)
  );

  if (entries.length === 0) {
    return (
      <p className="app-description">
        No additional information recorded.
      </p>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-3 tablet:grid-cols-2">
      {entries.map(([key, value]) => {
        const isObject =
          value !== null &&
          typeof value === "object" &&
          !Array.isArray(value);

        if (isObject) {
          return (
            <div
              key={key}
              className="min-w-0 space-y-3 rounded-lg border border-border p-4 tablet:col-span-2"
            >
              <h4 className="text-sm font-semibold">
                {formatFieldName(key)}
              </h4>

              <MetadataFields
                data={
                  value as Record<string, unknown>
                }
              />
            </div>
          );
        }

        if (Array.isArray(value)) {
          return (
            <div
              key={key}
              className="min-w-0 space-y-3 rounded-lg border border-border bg-background p-4 tablet:col-span-2"
            >
              <h4 className="text-sm font-semibold">
                {formatFieldName(key)}
              </h4>

              {value.length === 0 ? (
                <p className="app-description">
                  No items recorded.
                </p>
              ) : (
                <div className="space-y-3">
                  {value.map((item, index) => (
                    <div
                      key={index}
                      className="min-w-0 rounded-lg border border-border p-3"
                    >
                      {item !== null &&
                      typeof item === "object" ? (
                        <MetadataFields
                          data={
                            item as Record<
                              string,
                              unknown
                            >
                          }
                        />
                      ) : (
                        <p className="break-words text-sm">
                          {formatValue(key, item)}
                        </p>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          );
        }

        return (
          <dl
            key={key}
            className="min-w-0 rounded-lg border border-border bg-background p-4"
          >
            <DetailField
              label={formatFieldName(key)}
              value={formatValue(key, value)}
              className={getValueColor(
                key,
                value
              )}
            />
          </dl>
        );
      })}
    </div>
  );
}

export default function AuditDetails({
  log,
}: AuditDetailsProps) {
  const dialogRef =
    useRef<HTMLDialogElement>(null);

  const titleId = useId();

  const descriptionId = useId();

  const metadata =
    log.metadata !== null &&
    typeof log.metadata === "object" &&
    !Array.isArray(log.metadata)
      ? (log.metadata as Record<
          string,
          unknown
        >)
      : null;

  function openDialog() {
    dialogRef.current?.showModal();
  }

  function closeDialog() {
    dialogRef.current?.close();
  }

  return (
    <>
      <Button
        type="button"
        variant="primary"
        size="small"
        onClick={openDialog}
      >
        View Details
      </Button>

      <dialog
        ref={dialogRef}
        aria-labelledby={titleId}
        aria-describedby={descriptionId}
        className="
          fixed inset-0 m-auto
          max-h-[90dvh]
          w-[calc(100%-2rem)]
          max-w-2xl
          overflow-y-auto
          rounded-xl
          border border-border
          bg-surface
          p-0
          text-left
          text-foreground
          shadow-xl
          backdrop:bg-black/70
        "
      >
        {/* Modal header */}

        <header className="space-y-2 border-b border-border p-5 tablet:p-6">
          <h2
            id={titleId}
            className="text-xl font-bold tablet:text-2xl"
          >
            Activity Details
          </h2>

          <p
            id={descriptionId}
            className="app-description"
          >
            Detailed information about the
            recorded system activity.
          </p>
        </header>

        {/* Modal content */}

        <div className="space-y-6 p-5 tablet:p-6">

          {/* Activity overview */}

          <section className="space-y-3">
            <h3 className="app-section-title">
              Activity Overview
            </h3>

            <dl className="space-y-4 rounded-lg border border-border bg-background p-4">
              <DetailField
                label="Activity"
                value={getAuditActionLabel(
                  log.action
                )}
                className={getAuditActionColor(
                  log.action
                )}
              />

              <DetailField
                label="Description"
                value={log.description}
              />
            </dl>
          </section>

          {/* Actor information */}

          <section className="space-y-4">
            <h3 className="app-section-title">
              Performed By
            </h3>

            <dl className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <DetailField
                label="Full Name"
                value={`${log.actor.firstName} ${log.actor.lastName}`}
              />

              <DetailField
                label="Role"
                value={roleLabels[log.actor.role]}
              />

              <DetailField
                label="Email Address"
                value={log.actor.email}
              />

              <DetailField
                label="Date and Time (PKT)"
                value={dateFormatter.format(
                  new Date(log.createdAt)
                )}
              />
            </dl>
          </section>

          {/* Affected record */}

          <section className="space-y-4 border-t border-border pt-5">
            <h3 className="app-section-title">
              Affected Record
            </h3>

            <dl className="grid grid-cols-1 gap-4 tablet:grid-cols-2">
              <DetailField
                label="Record Type"
                value={log.entityType}
              />

              <DetailField
                label="Record Reference"
                value={
                  log.entityId ??
                  "Not provided"
                }
              />
            </dl>
          </section>

          {/* Recorded metadata */}

          <section className="space-y-4 border-t border-border pt-5">
            <h3 className="app-section-title">
              Recorded Changes
            </h3>

            {metadata ? (
              <MetadataFields data={metadata} />
            ) : (
              <p className="app-description">
                No additional information
                recorded for this activity.
              </p>
            )}
          </section>

          {/* Audit reference */}

          <section className="space-y-2 border-t border-border pt-5">
            <p className="text-xs text-muted">
              Audit Reference
            </p>

            <p className="break-all text-xs text-muted">
              {log.id}
            </p>
          </section>
        </div>

        {/* Modal footer */}

        <footer className="flex justify-end border-t border-border p-5 tablet:p-6">
          <Button
            type="button"
            variant="primary"
            onClick={closeDialog}
          >
            Close Details
          </Button>
        </footer>
      </dialog>
    </>
  );
}
