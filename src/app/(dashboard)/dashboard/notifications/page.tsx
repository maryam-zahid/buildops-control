import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import LoadingCard from "@/components/ui/loading-card";
import DemoDataNotice from "@/components/demo/demo-data-notice";
import NotificationCenter from "@/components/notifications/notification-center";

/* E4 Notifications. Demo data until the Notification model exists. */

async function NotificationsContent() {
  await requirePagePermission(Permission.NOTIFICATION_VIEW);

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Notifications"
        description="Task, approval, cost and workflow alerts for your projects."
      />

      <DemoDataNotice message="Demo notifications. Marking them as read lasts only until you reload the page." />

      <NotificationCenter />
    </div>
  );
}

export default function NotificationsPage() {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<LoadingCard label="Loading notifications..." />}>
          <NotificationsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}
