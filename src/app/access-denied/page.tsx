import PageContainer from "@/components/layout/page-container";
import Card from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";

export default function AccessDeniedPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background">
      <PageContainer size="compact">
        <Card className="space-y-6 text-center">
          <div
            aria-hidden="true"
            className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/10 text-3xl font-bold text-danger"
          >
            !
          </div>

          <div className="space-y-3">
            <p className="text-sm font-semibold text-danger">
              Permission Required
            </p>

            <h1 className="text-2xl font-bold tablet:text-3xl">
              Access Denied
            </h1>

            <p className="app-description">
              Your current account does not have
              permission to access this resource.
            </p>

            <p className="app-description">
              Contact your system administrator
              if you believe you should have access.
            </p>
          </div>

          <div className="flex flex-col justify-center gap-3 tablet:flex-row">
            <LinkButton href="/dashboard">
              Back to Dashboard
            </LinkButton>

            <LinkButton
              href="/"
              variant="secondary"
            >
              Home
            </LinkButton>
          </div>
        </Card>
      </PageContainer>
    </main>
  );
}