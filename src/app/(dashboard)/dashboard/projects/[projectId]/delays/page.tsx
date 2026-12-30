import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getDelayReportOptions, getProjectDelays } from "@/services/delays.service";
import { Role } from "@/generated/prisma/enums";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import DelayList from "@/components/delays/delay-list";
import { DelayReportForm } from "@/components/delays/delay-report-form";

type Props = { params: Promise<{ projectId: string }> };

/* E2 Delay Reports (live, Module 9). */

async function DelaysContent({ params }: Props) {
  const { projectId } = await params;

  const user = await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.DELAY_VIEW]);
  // SRS 6.9: the site supervisor reports in their project, the PM on any task.
  const canReport = user.role === Role.PROJECT_MANAGER || user.role === Role.SITE_SUPERVISOR;

  const [project, delays, reportOptions] = await Promise.all([
    getProjectById(projectId),
    getProjectDelays(projectId),
    canReport ? getDelayReportOptions(projectId).catch(() => ({ tasks: [] })) : Promise.resolve({ tasks: [] }),
  ]);

  if (!project) {
    notFound();
  }

  const count = (status: string) => delays.filter((delay) => delay.status === status).length;

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <PageHeader
        title="Delay Reports"
        description={`${project.name} · delays reported from site, linked to the records that explain them.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <StatGrid
        label="Delay counts"
        statistics={[
          { label: "Waiting for Review", value: count("REPORTED"), description: "Reported, not decided", tone: "warning" },
          { label: "Confirmed", value: count("CONFIRMED"), description: "Open confirmed delays", tone: "danger" },
          { label: "Resolved", value: count("RESOLVED"), description: "Work running again", tone: "success" },
          { label: "Dismissed", value: count("DISMISSED"), description: "Not a delay or a duplicate" },
        ]}
      />

      {reportOptions.tasks.length > 0 && (
        <details className="app-card">
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Report a delay on this project</summary>
          <div className="mt-4">
            <DelayReportForm tasks={reportOptions.tasks} />
          </div>
        </details>
      )}

      <DelayList projectId={projectId} delays={delays} />
    </div>
  );
}

export default function DelaysPage({ params }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading delay reports..." />}>
          <DelaysContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
