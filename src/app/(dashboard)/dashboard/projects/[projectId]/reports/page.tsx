import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getProjectSiteReports } from "@/services/project-site-reports.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import DailyReportList from "@/components/site/daily-report-list";
import SubmissionsList from "@/components/site/submissions-list";

type SiteReportsPageProps = {
  params: Promise<{ projectId: string }>;
};

/* Read-only monitoring of site records for the administrator and the
   project's manager. Submitting and verifying stay with workers and
   site supervisors. */

async function SiteReportsContent({ params }: SiteReportsPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [
    Permission.PROJECT_VIEW,
    Permission.SITE_REPORT_VIEW,
  ]);

  const [project, reports] = await Promise.all([
    getProjectById(projectId),
    getProjectSiteReports(projectId),
  ]);

  if (!project) {
    notFound();
  }

  const { progressReports, dailyReports } = reports;

  const count = (status: string) =>
    progressReports.filter((report) => report.status === status).length;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Site Reports"
        description={`${project.name} · read-only view of worker reports, verification results and daily site reports.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <StatGrid
        label="Site report statistics"
        statistics={[
          { label: "Awaiting Verification", value: count("SUBMITTED"), description: "Submitted by workers", tone: "warning" },
          { label: "Verified", value: count("VERIFIED"), description: "Counted in project progress", tone: "success" },
          {
            label: "Rejected / Evidence Requested",
            value: count("REJECTED") + count("EVIDENCE_REQUESTED"),
            description: "Returned to workers by supervisors",
            tone: "danger",
          },
          {
            label: "Reported Delays",
            value: progressReports.filter((report) => report.delayReason).length,
            description: "Worker reports with a delay reason",
          },
        ]}
      />

      <section className="space-y-4">
        <h2 className="app-section-title">Worker Progress Reports</h2>
        <SubmissionsList reports={progressReports} canAddEvidence={false} showWorker />
      </section>

      <section className="space-y-4">
        <h2 className="app-section-title">Daily Site Reports</h2>
        <DailyReportList
          reports={dailyReports}
          emptyText="No daily site reports for this project yet."
        />
      </section>
    </div>
  );
}

export default function SiteReportsPage({ params }: SiteReportsPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading site reports..." />}>
          <SiteReportsContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
