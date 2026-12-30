import { Suspense } from "react";
import { notFound } from "next/navigation";

import { requirePageProjectAccess } from "@/lib/project-access";
import { Permission } from "@/constants/permissions";
import { getDelayDetail, getDelayImpact } from "@/services/delays.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DelayReview from "@/components/delays/delay-review";
import DelayImpactPanel from "@/components/delays/delay-impact-panel";

type Props = { params: Promise<{ projectId: string; delayId: string }> };

/* E3 Delay Chain (live): review causes, decide, corrective action, resolve. */

async function DelayContent({ params }: Props) {
  const { projectId, delayId } = await params;

  await requirePageProjectAccess(projectId, [Permission.PROJECT_VIEW, Permission.DELAY_VIEW]);

  const [delay, impact] = await Promise.all([getDelayDetail(projectId, delayId), getDelayImpact(projectId, delayId)]);

  if (!delay) {
    notFound();
  }

  return (
    <div className="min-w-0 space-y-6 desktop:space-y-8">
      <PageHeader
        title="Delay Chain"
        description={`${delay.code} · ${delay.projectName}`}
        backHref={`/dashboard/projects/${projectId}/delays`}
        backLabel="Back to Delays"
      />
      <DelayReview
        projectId={projectId}
        delay={delay}
        affected={(impact?.affected ?? []).filter((task) => task.startShiftDays > 0).slice(0, 6).map((task) => ({ code: `+${task.startShiftDays}d`, name: task.name }))}
        impact={impact ? <DelayImpactPanel projectId={projectId} impact={impact} /> : null}
      />
    </div>
  );
}

export default function DelayPage({ params }: Props) {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<LoadingCard label="Loading delay chain..." />}>
          <DelayContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}
