import { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import PageContainer from "@/components/layout/page-container";

/* Shown when a project, task or record does not exist. */

export default function DashboardNotFound() {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Card className="space-y-5">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-foreground">Page not found</h1>
            <p className="app-description">
              The record you are looking for does not exist or is no longer available.
            </p>
          </div>

          <div className="app-form-actions">
            <LinkButton href="/dashboard">Back to Dashboard</LinkButton>
          </div>
        </Card>
      </PageContainer>
    </main>
  );
}
