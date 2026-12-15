import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";
import Link from "next/link";

import PageContainer from "@/components/layout/page-container";
import { LinkButton } from "@/components/ui/button";

function SignInContent() {
  return (
    <SignIn
      routing="path"
      path="/sign-in"
      fallbackRedirectUrl="/dashboard"
      appearance={{
        elements: {
          rootBox: "w-full max-w-full",
          cardBox: "w-full max-w-full",
        },
      }}
    />
  );
}

export default function SignInPage() {
  return (
    <main className="flex min-h-dvh items-center justify-center bg-background">
      <PageContainer size="compact">
        <div className="space-y-6">
          <div className="space-y-3 text-center">
            <Link
              href="/"
              className="text-2xl font-bold text-primary tablet:text-3xl"
            >
              BuildOps Control
            </Link>

            <p className="app-description">
              Sign in to your authorized workspace.
            </p>
          </div>

          <div className="flex min-w-0 justify-center">
            <Suspense
              fallback={
                <p
                  role="status"
                  className="app-description"
                >
                  Loading secure sign-in...
                </p>
              }
            >
              <SignInContent />
            </Suspense>
          </div>

          <div className="space-y-4 text-center">
            <p className="app-description">
              Accounts are managed by your system
              administrator.
            </p>

            <LinkButton
              href="/"
              variant="secondary"
            >
              Back to Home
            </LinkButton>
          </div>
        </div>
      </PageContainer>
    </main>
  );
}