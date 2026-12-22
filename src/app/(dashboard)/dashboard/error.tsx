"use client";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import PageContainer from "@/components/layout/page-container";

/* Shown when a dashboard page fails unexpectedly. */

type DashboardErrorProps = {
  error: Error & { digest?: string };
  reset: () => void;
};

export default function DashboardError({ error, reset }: DashboardErrorProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Card className="space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">
              Something went wrong
            </h1>
            <p className="app-description">
              This page could not be loaded. Try again, or go back to your dashboard.
            </p>
            {error.digest && (
              <p className="text-xs text-muted">Reference: {error.digest}</p>
            )}
          </div>

          <div className="app-form-actions">
            <LinkButton href="/dashboard" variant="secondary">
              Back to Dashboard
            </LinkButton>
            <Button type="button" onClick={reset}>
              Try Again
            </Button>
          </div>
        </Card>
      </PageContainer>
    </main>
  );
}
