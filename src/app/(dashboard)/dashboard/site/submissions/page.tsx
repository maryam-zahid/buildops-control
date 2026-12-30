import { Suspense } from "react";

import { Role } from "@/generated/prisma/enums";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getMySubmissions } from "@/services/progress-reports.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import { LinkButton } from "@/components/ui/button";
import LoadingCard from "@/components/ui/loading-card";
import StatGrid from "@/components/ui/stat-grid";
import SubmissionsList from "@/components/site/submissions-list";

async function SubmissionsContent() {
  const user = await requirePagePermission(Permission.PROGRESS_SUBMIT);

  const reports = await getMySubmissions();

  const count = (status: string) =>
    reports.filter((report) => report.status === status).length;

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="My Submissions"
        description="Progress you reported and your supervisor's decisions."
        actions={
          user.role === Role.WORKER ? (
            <LinkButton href="/dashboard/site/my-tasks">Submit Progress</LinkButton>
          ) : undefined
        }
      />

      <StatGrid
        label="Submission statistics"
        statistics={[
          { label: "Awaiting Review", value: count("SUBMITTED"), description: "Waiting for your supervisor" },
          {
            label: "Evidence Requested",
            value: count("EVIDENCE_REQUESTED"),
            description: "Add photos to continue",
            tone: "warning",
          },
          { label: "Verified", value: count("VERIFIED") + count("CORRECTED"), description: "Counted in progress", tone: "success" },
          { label: "Rejected", value: count("REJECTED"), description: "Not counted", tone: "danger" },
        ]}
      />

      <SubmissionsList reports={reports} canAddEvidence={user.role === Role.WORKER} />
    </div>
  );
}

export default function SubmissionsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading submissions..." />}>
          <SubmissionsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
