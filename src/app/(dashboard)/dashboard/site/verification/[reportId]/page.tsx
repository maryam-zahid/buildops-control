import { Suspense } from "react";
import { notFound, redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getReportForReview } from "@/services/verification.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card, { CardHeader } from "@/components/ui/card";
import LoadingCard from "@/components/ui/loading-card";
import StatusText from "@/components/ui/status-text";
import PhotoGallery from "@/components/site/photo-gallery";
import ReviewForm from "@/components/site/review-form";

import {
  formatDate,
  formatQuantity,
  reportStatusColors,
  reportStatusLabels,
} from "@/constants/project";

type ReviewPageProps = {
  params: Promise<{ reportId: string }>;
};

async function ReviewContent({ params }: ReviewPageProps) {
  const user = await requirePagePermission(Permission.PROGRESS_VERIFY);

  if (user.role !== Role.SITE_SUPERVISOR) {
    redirect("/dashboard/site/verification");
  }

  const { reportId } = await params;

  const report = await getReportForReview(reportId);

  if (!report) {
    notFound();
  }

  const unit = report.unit ?? "%";

  return (
    <>
      <PageHeader
        title="Review Progress Report"
        description={`${report.taskName} · ${report.projectName}`}
        backHref="/dashboard/site/verification"
        backLabel="Back to Verification Queue"
      />

      <Card className="mb-6 space-y-5">
        <CardHeader
          title="Submitted Work"
          actions={
            <StatusText
              label={reportStatusLabels[report.status]}
              colorClass={reportStatusColors[report.status]}
            />
          }
        />

        <dl className="grid grid-cols-2 gap-4 text-sm tablet:grid-cols-3">
          <div>
            <dt className="app-description">Worker</dt>
            <dd className="font-medium">{report.workerName}</dd>
          </div>
          <div>
            <dt className="app-description">Work Date</dt>
            <dd className="font-medium">{formatDate(report.workDate)}</dd>
          </div>
          <div>
            <dt className="app-description">Reported Quantity</dt>
            <dd className="font-medium">{formatQuantity(report.quantity, unit)}</dd>
          </div>
          <div>
            <dt className="app-description">Planned Quantity</dt>
            <dd className="font-medium">{formatQuantity(report.plannedQuantity, report.unit)}</dd>
          </div>
          <div>
            <dt className="app-description">Verified Before</dt>
            <dd className="font-medium">{formatQuantity(report.taskVerifiedQuantity, unit)}</dd>
          </div>
          <div>
            <dt className="app-description">Remaining</dt>
            <dd className="font-medium">{formatQuantity(report.remainingQuantity, unit)}</dd>
          </div>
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

        <PhotoGallery photos={report.photos} label="Work evidence" />
      </Card>

      {report.status === "SUBMITTED" ? (
        <ReviewForm report={report} />
      ) : (
        <Card>
          <p className="app-description">This report has already been reviewed.</p>
        </Card>
      )}
    </>
  );
}

export default function ReviewReportPage({ params }: ReviewPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading report..." />}>
          <ReviewContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
