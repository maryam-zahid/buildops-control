import Card from "@/components/ui/card";

import { formatDate } from "@/constants/project";

import type { DailySiteReportItem } from "@/types/progress.types";

/* Daily site report cards. Used on the supervisor's Daily Site Reports
   page and on each project's read-only Site Reports page. */

export default function DailyReportList({
  reports,
  emptyText = "No daily reports submitted yet.",
}: {
  reports: DailySiteReportItem[];
  emptyText?: string;
}) {
  if (reports.length === 0) {
    return (
      <Card>
        <p className="app-description">{emptyText}</p>
      </Card>
    );
  }

  return (
    <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
      {reports.map((report) => (
        <Card key={report.id} className="space-y-3">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <h3 className="font-semibold">{formatDate(report.reportDate)}</h3>
              <p className="text-sm text-muted">
                {report.supervisorName
                  ? `${report.projectName} · ${report.supervisorName}`
                  : report.projectName}
              </p>
            </div>
            <p className="text-sm font-semibold tabular-nums">
              {report.manpowerCount} workers
            </p>
          </div>

          <dl className="space-y-2 text-sm">
            {[
              { label: "Work Performed", value: report.workPerformed },
              { label: "Material Usage", value: report.materialNote },
              { label: "Equipment Usage", value: report.equipmentNote },
              { label: "Issues and Delays", value: report.issues },
              { label: "Weather", value: report.weather },
              { label: "Supervisor Remarks", value: report.remarks },
            ].map((item) => (
              <div key={item.label}>
                <dt className="app-description">{item.label}</dt>
                <dd className="whitespace-pre-line break-words">
                  {item.value ?? "None recorded"}
                </dd>
              </div>
            ))}
          </dl>
        </Card>
      ))}
    </div>
  );
}
