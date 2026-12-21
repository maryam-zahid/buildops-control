import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getDailyReports } from "@/services/daily-reports.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DailyReportForm from "@/components/site/daily-report-form";
import RoleNotice from "@/components/site/role-notice";

import { formatDate } from "@/constants/project";

async function DailyReportsContent() {
  await requirePagePermission(Permission.DAILY_REPORT_MANAGE);

  const { reports, projects, canSubmit } = await getDailyReports();

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Daily Site Reports"
        description="Record manpower, material and equipment usage, and issues for each working day."
      />

      {!canSubmit ? (
        <RoleNotice
          title="Daily reports are written by site supervisors"
          description="Administrators can review project records but do not submit daily site reports."
        />
      ) : projects.length === 0 ? (
        <EmptyState
          title="No projects assigned"
          description="Ask the administrator to add you to a project before submitting daily reports."
        />
      ) : (
        <DailyReportForm projects={projects} />
      )}

      <section className="space-y-4">
        <h2 className="app-section-title">Recent Reports</h2>

        {reports.length === 0 ? (
          <Card>
            <p className="app-description">No daily reports submitted yet.</p>
          </Card>
        ) : (
          <div className="grid grid-cols-1 gap-4 desktop:grid-cols-2">
            {reports.map((report) => (
              <Card key={report.id} className="space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h3 className="font-semibold">{formatDate(report.reportDate)}</h3>
                    <p className="text-sm text-muted">{report.projectName}</p>
                  </div>
                  <p className="text-sm font-semibold tabular-nums">
                    {report.manpowerCount} workers
                  </p>
                </div>

                <dl className="space-y-2 text-sm">
                  {[
                    { label: "Material Usage", value: report.materialNote },
                    { label: "Equipment Usage", value: report.equipmentNote },
                    { label: "Issues and Delays", value: report.issues },
                  ].map((item) => (
                    <div key={item.label}>
                      <dt className="app-description">{item.label}</dt>
                      <dd className="whitespace-pre-line break-words">{item.value ?? "None recorded"}</dd>
                    </div>
                  ))}
                </dl>
              </Card>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

export default function DailyReportsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading daily reports..." />}>
          <DailyReportsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
