import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { formatNumber, formatSignedNumber } from "@/constants/format";
import { formatDate } from "@/constants/project";
import { getProjectById } from "@/services/projects.service";
import {
  boqVersionStatusColors,
  boqVersionStatusLabels,
  getDemoBoqVersions,
  getDemoVersionChanges,
} from "@/demo/boq";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card, { CardHeader } from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import StatusText from "@/components/ui/status-text";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import CostPageLinks from "@/components/cost/cost-page-links";

type VersionsPageProps = {
  params: Promise<{ projectId: string }>;
};

/* B6 BOQ Versions and History (read-only, demo data). */

async function VersionsContent({ params }: VersionsPageProps) {
  const { projectId } = await params;

  await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.COST_VIEW]);

  const project = await getProjectById(projectId);

  if (!project) {
    notFound();
  }

  const versions = getDemoBoqVersions();
  const changes = getDemoVersionChanges();

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="BOQ Versions"
        description={`${project.name} · the latest locked version is the cost baseline. Every approved budget change creates a new version.`}
        backHref={`/dashboard/projects/${projectId}`}
        backLabel="Back to Project"
      />

      <CostPageLinks projectId={projectId} current="versions" />

      <DemoDataNotice message="Demo version history." />

      <Card className="space-y-5">
        <CardHeader title="Versions" />

        <div className="space-y-4 desktop:hidden">
          {versions.map((version) => (
            <div key={version.version} className="space-y-1 border-t border-border pt-4 first:border-t-0 first:pt-0">
              <div className="flex items-start justify-between gap-3">
                <p className="font-semibold">Version {version.version}</p>
                <StatusText
                  label={boqVersionStatusLabels[version.status]}
                  colorClass={boqVersionStatusColors[version.status]}
                />
              </div>
              <p className="text-sm">PKR {formatNumber(version.total)}</p>
              <p className="text-sm text-muted">
                {version.reason} · {formatDate(version.date)}
              </p>
            </div>
          ))}
        </div>

        <div className="hidden overflow-x-auto desktop:block">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Version</th>
                <th scope="col" className="p-3">Status</th>
                <th scope="col" className="p-3 text-right">Total (PKR)</th>
                <th scope="col" className="p-3 text-right">Change (PKR)</th>
                <th scope="col" className="p-3">Reason</th>
                <th scope="col" className="p-3">Approved by</th>
                <th scope="col" className="p-3">Date</th>
              </tr>
            </thead>
            <tbody>
              {versions.map((version) => (
                <tr key={version.version} className="border-b border-border last:border-b-0">
                  <td className="p-3 font-medium">v{version.version}</td>
                  <td className="p-3">
                    <StatusText
                      label={boqVersionStatusLabels[version.status]}
                      colorClass={boqVersionStatusColors[version.status]}
                    />
                  </td>
                  <td className="p-3 text-right tabular-nums">{formatNumber(version.total)}</td>
                  <td className="p-3 text-right tabular-nums">
                    {version.changeFromPrevious === null ? "—" : formatSignedNumber(version.changeFromPrevious)}
                  </td>
                  <td className="p-3">{version.reason}</td>
                  <td className="p-3">{version.approvedByName ?? "—"}</td>
                  <td className="whitespace-nowrap p-3">{formatDate(version.date)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card className="space-y-5">
        <CardHeader title="What Changed: v1 → v2" />
        <div className="overflow-x-auto">
          <table className="app-table w-full text-left text-sm">
            <thead>
              <tr className="border-b border-border">
                <th scope="col" className="p-3">Item</th>
                <th scope="col" className="p-3 text-right">v1 total (PKR)</th>
                <th scope="col" className="p-3 text-right">v2 total (PKR)</th>
                <th scope="col" className="p-3 text-right">Difference (PKR)</th>
                <th scope="col" className="p-3">Budget change</th>
              </tr>
            </thead>
            <tbody>
              {changes.map((change) => {
                const difference = change.newTotal - change.previousTotal;

                return (
                  <tr key={change.itemLabel} className="border-b border-border last:border-b-0">
                    <td className="p-3">{change.itemLabel}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(change.previousTotal)}</td>
                    <td className="p-3 text-right tabular-nums">{formatNumber(change.newTotal)}</td>
                    <td className={`p-3 text-right font-semibold tabular-nums ${difference > 0 ? "text-danger" : "text-success"}`}>
                      {formatSignedNumber(difference)}
                    </td>
                    <td className="p-3">{change.budgetChangeCode}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  );
}

export default function BoqVersionsPage({ params }: VersionsPageProps) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading BOQ versions..." />}>
          <VersionsContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
