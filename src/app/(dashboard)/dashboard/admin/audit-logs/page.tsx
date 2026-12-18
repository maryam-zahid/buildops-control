import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";

import {
  getAuditLogs,
  getAuditStatistics,
} from "@/services/audit.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";

import Card from "@/components/ui/card";

import AuditDirectory from "@/components/audit/audit-directory";

async function AuditLogsContent() {
await requirePagePermission(
  Permission.AUDIT_VIEW
);
  const [logs, statistics] =
    await Promise.all([
      getAuditLogs(),
      getAuditStatistics(),
    ]);

  const directoryLogs = logs.map(
    (log) => ({
      ...log,

      createdAt:
        log.createdAt.toISOString(),
    })
  );

  const stats = [
    {
      label: "Total Activities",
      value: statistics.totalActivities,
    },

    {
      label: "Today's Activities",
      value: statistics.todayActivities,
    },

    {
      label: "Activity Types",
      value: statistics.activityTypes,
    },
  ];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Audit Logs"
        description="Monitor administrative activities and recorded system changes."
        backHref="/dashboard/admin"
        backLabel="Back to Administration"
      />

      <section
        aria-label="Audit statistics"
        className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3 desktop:gap-6"
      >
        {stats.map((stat) => (
          <Card
            key={stat.label}
            className="space-y-3"
          >
            <p className="app-description">
              {stat.label}
            </p>

            <p className="text-3xl font-bold tabular-nums wide:text-4xl">
              {stat.value}
            </p>
          </Card>
        ))}
      </section>

      {statistics.totalActivities >
        directoryLogs.length && (
        <p className="app-description">
          Showing the latest{" "}
          {directoryLogs.length} activities.
          Older records are retained in the
          database.
        </p>
      )}

      <AuditDirectory logs={directoryLogs} />
    </div>
  );
}

function AuditLogsLoading() {
  return (
    <Card>
      <p
        role="status"
        className="app-description"
      >
        Loading audit logs...
      </p>
    </Card>
  );
}

export default function AuditLogsPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense
          fallback={<AuditLogsLoading />}
        >
          <AuditLogsContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}