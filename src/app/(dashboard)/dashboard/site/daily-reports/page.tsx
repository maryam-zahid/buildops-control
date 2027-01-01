import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getDailyReports } from "@/services/daily-reports.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import DailyReportForm from "@/components/site/daily-report-form";
import DailyReportList from "@/components/site/daily-report-list";
import RoleNotice from "@/components/site/role-notice";
import ReceivedToday from "@/components/site/received-today";
import { todayInPakistan } from "@/lib/dates";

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
          title="No active projects"
          description="Daily reports are saved for active projects you belong to. A project becomes active when its plan is approved and the Client has locked the BOQ."
        />
      ) : (
        <>
          <ReceivedToday projects={projects.map((project) => ({ id: project.id, name: project.name }))} today={todayInPakistan()} />
          <DailyReportForm projects={projects} />
        </>
      )}

      <section className="space-y-4">
        <h2 className="app-section-title">Recent Reports</h2>

        <DailyReportList reports={reports} />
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
