import { Suspense } from "react";

import { SignOutButton } from "@clerk/nextjs";
import { auth } from "@clerk/nextjs/server";

import AuthNavbar from "@/components/auth/auth-navbar";

import PageContainer from "@/components/layout/page-container";

import Card from "@/components/ui/card";

import Button, {
  LinkButton,
} from "@/components/ui/button";

async function AccessDeniedSignOut() {
  const { userId } = await auth();

  if (!userId) {
    return (
      <LinkButton
        href="/sign-in"
        variant="primary"
      >
        Sign In
      </LinkButton>
    );
  }

  return (
    <SignOutButton redirectUrl="/sign-in">
      <Button variant="danger">
        Sign Out
      </Button>
    </SignOutButton>
  );
}

export default function AccessDeniedPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <AuthNavbar />

      <main className="flex flex-1 items-center justify-center">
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
                Your current account does not
                have permission to access this
                resource.
              </p>

              <p className="app-description">
                Contact your system administrator
                if you believe you should have
                access.
              </p>
            </div>

            <div className="flex flex-col justify-center gap-3 tablet:flex-row tablet:flex-wrap">
              <LinkButton
                href="/dashboard"
                variant="primary"
              >
                Back to Dashboard
              </LinkButton>

              <Suspense fallback={null}>
                <AccessDeniedSignOut />
              </Suspense>
            </div>
          </Card>
        </PageContainer>
      </main>
    </div>
  );
}