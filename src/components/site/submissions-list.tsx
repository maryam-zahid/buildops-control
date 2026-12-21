"use client";

import { useMemo, useState } from "react";

import Button from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import StatusText from "@/components/ui/status-text";
import EvidenceForm from "@/components/site/evidence-form";
import PhotoGallery from "@/components/site/photo-gallery";

import {
  formatDate,
  formatQuantity,
  reportStatusColors,
  reportStatusLabels,
} from "@/constants/project";

import type { ProgressReportStatus } from "@/generated/prisma/enums";
import type { ProgressReportItem } from "@/types/progress.types";

export default function SubmissionsList({
  reports,
  canAddEvidence,
  showWorker = false,
}: {
  reports: ProgressReportItem[];
  canAddEvidence: boolean;
  // Monitoring views list reports from many workers.
  showWorker?: boolean;
}) {
  const [statusFilter, setStatusFilter] = useState<ProgressReportStatus | "ALL">("ALL");

  const filtered = useMemo(
    () => reports.filter((report) => statusFilter === "ALL" || report.status === statusFilter),
    [reports, statusFilter]
  );

  return (
    <div className="min-w-0 space-y-5">
      <Card className="flex flex-col gap-4 tablet:flex-row tablet:items-end tablet:justify-between">
        <div className="min-w-0 space-y-2 tablet:w-72">
          <label htmlFor="report-status-filter" className="app-label">
            Status
          </label>
          <select
            id="report-status-filter"
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value as ProgressReportStatus | "ALL")}
            className="app-input"
          >
            <option value="ALL">All Statuses</option>
            {Object.entries(reportStatusLabels).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </div>

        <div className="flex flex-col gap-3 tablet:flex-row tablet:items-center">
          <p aria-live="polite" className="app-description">
            Showing {filtered.length} of {reports.length} submissions
          </p>
          <Button
            type="button"
            variant="secondary"
            onClick={() => setStatusFilter("ALL")}
            disabled={statusFilter === "ALL"}
          >
            Reset Filter
          </Button>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title={reports.length === 0 ? "No submissions yet" : "No matching submissions"}
          description={
            reports.length === 0
              ? showWorker
                ? "Worker progress reports for this project appear here."
                : "Progress you submit from My Tasks appears here with your supervisor's decision."
              : "Try another status."
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
          {filtered.map((report) => (
            <Card key={report.id} className="space-y-4">
              <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="break-words text-lg font-semibold">{report.taskName}</h3>
                  <p className="text-sm text-muted">
                    {showWorker ? `${report.projectName} · ${report.workerName}` : report.projectName}
                  </p>
                </div>
                <StatusText
                  label={reportStatusLabels[report.status]}
                  colorClass={reportStatusColors[report.status]}
                />
              </div>

              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <dt className="app-description">Work Date</dt>
                  <dd>{formatDate(report.workDate)}</dd>
                </div>
                <div>
                  <dt className="app-description">Reported</dt>
                  <dd>{formatQuantity(report.quantity, report.unit ?? "%")}</dd>
                </div>
                {report.verifiedQuantity !== null && (
                  <div>
                    <dt className="app-description">Verified</dt>
                    <dd>{formatQuantity(report.verifiedQuantity, report.unit ?? "%")}</dd>
                  </div>
                )}
                {report.verifierName && (
                  <div>
                    <dt className="app-description">Reviewed By</dt>
                    <dd>{report.verifierName}</dd>
                  </div>
                )}
              </dl>

              {report.note && (
                <p className="text-sm">
                  <span className="text-muted">Worker note: </span>
                  {report.note}
                </p>
              )}

              {report.delayReason && (
                <p className="text-sm text-warning">
                  <span className="font-medium">Delay reason: </span>
                  {report.delayReason}
                </p>
              )}

              {report.feedback && (
                <p className="rounded-lg bg-surface-hover p-3 text-sm">
                  <span className="font-medium">Supervisor feedback: </span>
                  {report.feedback}
                </p>
              )}

              <PhotoGallery photos={report.photos} label={`Evidence for ${report.taskName}`} />

              {canAddEvidence && report.status === "EVIDENCE_REQUESTED" && (
                <EvidenceForm reportId={report.id} />
              )}
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
