import { Suspense } from "react";

import PageContainer from "@/components/layout/page-container";

import Card from "@/components/ui/card";

import DashboardRouter from "@/components/dashboards/dashboard-router";

function DashboardLoading() {
  return (
    <Card>
      <div
        role="status"
        className="flex items-center gap-3"
      >
        <div
          aria-hidden="true"
          className="
            h-5 w-5 animate-spin
            rounded-full
            border-2 border-primary
            border-t-transparent
          "
        />

        <p className="app-description">
          Loading your workspace...
        </p>
      </div>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<DashboardLoading />}>
          <DashboardRouter />
        </Suspense>
      </PageContainer>
    </main>
  );
}