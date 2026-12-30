import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getProjectById } from "@/services/projects.service";
import { getDelayReportOptions, getDelayReportSuggestions, getProjectDelays } from "@/services/delays.service";
import { summarizeDelays } from "@/lib/delay-rules";
import { formatDate } from "@/constants/project";
import { Role } from "@/generated/prisma/enums";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import DelayList from "@/components/delays/delay-list";
import { DelayReportForm } from "@/components/delays/delay-report-form";
import Card, { CardHeader } from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";

type Props = { params: Promise<{ projectId: string }>; searchParams: Promise<{ report?: string }> };

/* E2 Delay Reports (live, Module 9). */

async function DelaysContent({ params, searchParams }: Props) {
  const { projectId } = await params;
  const { report } = await searchParams;

  const user = await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.DELAY_VIEW]);
  // SRS 6.9: the site supervisor reports in their project, the PM on any task.
  const canReport = user.role === Role.PROJECT_MANAGER || user.role === Role.SITE_SUPERVISOR;

  const isManager = user.role === Role.PROJECT_MANAGER;

  const [project, delays, reportOptions, suggestions] = await Promise.all([
    getProjectById(projectId),
    getProjectDelays(projectId),
    canReport ? getDelayReportOptions(projectId).catch(() => ({ tasks: [] })) : Promise.resolve({ tasks: [] }),
    isManager ? getDelayReportSuggestions(projectId).catch(() => []) : Promise.resolve([]),
  ]);
  const summary = summarizeDelays(delays);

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

      {suggestions.length > 0 && (
        <Card className="space-y-4">
          <CardHeader
            title="Suggested Delay Reports"
            description="Blocked tasks whose planned start has passed and that have no open delay. Reporting one pre-fills the cause from the task's readiness."
          />
          <ul className="divide-y divide-border">
            {suggestions.map((item) => (
              <li key={item.taskId} className="flex flex-col gap-2 py-3 first:pt-0 last:pb-0 tablet:flex-row tablet:items-center tablet:justify-between">
                <div className="min-w-0 text-sm">
                  <p className="font-semibold">{item.taskName}</p>
                  <p className="text-muted">Planned start {formatDate(item.plannedStart)} · {item.summary}</p>
                </div>
                <LinkButton href={`?report=${item.taskId}#report-delay`} size="small" variant="secondary">
                  Report delay
                </LinkButton>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {summary.counted > 0 && (
        <Card className="space-y-4">
          <CardHeader
            title="Delay Summary"
            description={`${summary.counted} delay${summary.counted === 1 ? "" : "s"} (dismissed left out) · ${
              summary.totalImpactDays > 0 ? `+${summary.totalImpactDays} days` : "no days"
            } added to the project finish by confirmed delays, as recorded when each was confirmed.`}
          />
          <div className="overflow-x-auto">
            <table className="w-full min-w-[28rem] text-left text-sm">
              <thead className="text-muted">
                <tr>
                  <th className="py-2 pr-3 font-medium">Cause type</th>
                  <th className="py-2 pr-3 font-medium">Delays</th>
                  <th className="py-2 pr-3 font-medium">Confirmed</th>
                  <th className="py-2 font-medium">Project impact</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {summary.causes.map((cause) => (
                  <tr key={cause.causeType}>
                    <td className="py-2 pr-3">{cause.label}</td>
                    <td className="py-2 pr-3">{cause.count}</td>
                    <td className="py-2 pr-3">{cause.confirmed}</td>
                    <td className="py-2">{cause.impactDays > 0 ? `+${cause.impactDays} days` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {reportOptions.tasks.length > 0 && (
        <details className="app-card" open={Boolean(report)}>
          <summary className="min-h-11 cursor-pointer content-center font-semibold">Report a delay on this project</summary>
          <div className="mt-4">
            <DelayReportForm key={report ?? "new"} tasks={reportOptions.tasks} initialTaskId={report} />
          </div>
        </details>
      )}

      <DelayList projectId={projectId} delays={delays} />
    </div>
  );
}

export default function DelaysPage({ params, searchParams }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading delay reports..." />}>
          <DelaysContent params={params} searchParams={searchParams} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
