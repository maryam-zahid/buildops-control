import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getVerificationQueue } from "@/services/verification.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import LoadingCard from "@/components/ui/loading-card";
import RoleNotice from "@/components/site/role-notice";

import { formatDate, formatQuantity } from "@/constants/project";

async function VerificationContent() {
  const user = await requirePagePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    return (
      <>
        <PageHeader title="Verification Queue" description="Progress reports waiting for review." />
        <RoleNotice
          title="Verification is done by site supervisors"
          description="Only the site supervisor of a task can verify its progress, and never their own submission."
        />
      </>
    );
  }

  const reports = await getVerificationQueue();

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Verification Queue"
        description="Oldest reports first. Only verified quantity counts toward task, phase and project progress."
      />

      {reports.length === 0 ? (
        <EmptyState
          title="Queue is empty"
          description="New worker submissions for your tasks will appear here."
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {reports.map((report) => (
              <Card key={report.id} className="space-y-4">
                <div className="min-w-0">
                  <h3 className="break-words text-lg font-semibold">{report.taskName}</h3>
                  <p className="text-sm text-muted">{report.projectName}</p>
                </div>
                <dl className="grid grid-cols-2 gap-3 text-sm">
                  <div>
                    <dt className="app-description">Worker</dt>
                    <dd>{report.workerName}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Work Date</dt>
                    <dd>{formatDate(report.workDate)}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Reported</dt>
                    <dd>{formatQuantity(report.quantity, report.unit ?? "%")}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Photos</dt>
                    <dd>{report.photos.length}</dd>
                  </div>
                </dl>
                <div className="border-t border-border pt-4">
                  <LinkButton href={`/dashboard/site/verification/${report.id}`} size="small" fullWidth>
                    Review Report
                  </LinkButton>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Task</th>
                    <th scope="col" className="p-3">Project</th>
                    <th scope="col" className="p-3">Worker</th>
                    <th scope="col" className="p-3">Work Date</th>
                    <th scope="col" className="p-3">Reported</th>
                    <th scope="col" className="p-3">Photos</th>
                    <th scope="col" className="p-3">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {reports.map((report) => (
                    <tr key={report.id} className="border-b border-border last:border-b-0 hover:bg-background/50">
                      <td className="p-3 font-medium">{report.taskName}</td>
                      <td className="p-3">{report.projectName}</td>
                      <td className="p-3">{report.workerName}</td>
                      <td className="whitespace-nowrap p-3">{formatDate(report.workDate)}</td>
                      <td className="p-3">{formatQuantity(report.quantity, report.unit ?? "%")}</td>
                      <td className="p-3 tabular-nums">{report.photos.length}</td>
                      <td className="p-3">
                        <LinkButton href={`/dashboard/site/verification/${report.id}`} size="small">
                          Review Report
                        </LinkButton>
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

export default function VerificationPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading verification queue..." />}>
          <VerificationContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
