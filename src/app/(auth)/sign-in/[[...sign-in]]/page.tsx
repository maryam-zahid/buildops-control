import { Suspense } from "react";
import { SignIn } from "@clerk/nextjs";

import PageContainer from "@/components/layout/page-container";

const features = [
  "Project planning and scheduling",
  "Verified construction progress",
  "Material and cost management",
  "Role-based secure access",
];

function SignInContent() {
  return (
    <SignIn
      routing="path"
      path="/sign-in"
      fallbackRedirectUrl="/dashboard"
    appearance={{
  variables: {
    colorPrimary: "#fbbf24",
    colorPrimaryForeground: "#0f172a",
    colorBackground: "#ffffff",
    colorForeground: "#0f172a",
    colorMutedForeground: "#64748b",
    colorDanger: "#dc2626",
    borderRadius: "0.5rem",
    fontFamily: "Arial, Helvetica, sans-serif",
  },

  elements: {
    rootBox: "w-full max-w-full",

    cardBox: "w-full max-w-full shadow-none",

    card: "border border-slate-200 shadow-sm",

    headerTitle: "text-xl font-bold",

    headerSubtitle: "text-sm text-slate-500",

    formFieldLabel: "text-sm font-medium",

    formFieldInput:
      "min-h-11 rounded-lg border border-slate-300 bg-white text-slate-950",

    formButtonPrimary:
      "min-h-11 rounded-lg bg-[#fbbf24] text-slate-950 font-semibold shadow-none hover:bg-[#f59e0b]",

    footerActionLink: {
      color: "#92400e",
      fontWeight: 500,
    },

    formFieldAction: {
      color: "#92400e",
      fontWeight: 500,
    },
  },
}}
    />
  );
}

function SignInLoading() {
  return (
    <div
      role="status"
      className="app-card flex items-center justify-center gap-3"
    >
      <div
        aria-hidden="true"
        className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"
      />

      <p className="app-description">
        Loading secure sign-in...
      </p>
    </div>
  );
}

export default function SignInPage() {
  return (
    <main className="flex flex-1 items-center bg-background">
      <PageContainer>
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 overflow-hidden rounded-2xl border border-border bg-surface desktop:grid-cols-2">

          {/* Desktop branding section */}

          <section className="navigation-theme hidden flex-col justify-center gap-8 bg-surface p-10 desktop:flex wide:p-14">
            <div className="space-y-5">
              <p className="text-xs font-semibold uppercase tracking-wider text-primary">
                Integrated Construction Management
              </p>

              <h1 className="text-4xl font-bold leading-tight text-foreground wide:text-5xl">
                Plan. Execute. Control.
              </h1>

              <p className="text-base leading-relaxed text-muted">
                One secure workspace for your
                entire construction team.
              </p>
            </div>

            <div className="space-y-4 border-t border-border pt-8">
              {features.map((feature) => (
                <div
                  key={feature}
                  className="flex items-center gap-3"
                >
                  <span
                    aria-hidden="true"
                    className="h-2 w-2 shrink-0 rounded-full bg-primary"
                  />

                  <p className="text-sm text-foreground">
                    {feature}
                  </p>
                </div>
              ))}
            </div>
          </section>

          {/* Authentication section */}

          <section className="flex min-w-0 flex-col justify-center px-4 py-8 tablet:px-10 tablet:py-12 desktop:px-12 wide:px-16">
            <div className="mx-auto w-full max-w-md space-y-6">
              <div className="space-y-2 text-center">
                <p className="text-sm font-semibold text-primary-text">
                  Secure Workspace
                </p>

                <h2 className="text-2xl font-bold text-foreground tablet:text-3xl">
                  Welcome Back
                </h2>

                <p className="app-description">
                  Sign in to your authorized
                  workspace.
                </p>
              </div>

              <div className="flex min-w-0 justify-center">
                <Suspense
                  fallback={<SignInLoading />}
                >
                  <SignInContent />
                </Suspense>
              </div>

              <p className="text-center text-xs leading-relaxed text-muted tablet:text-sm">
                Accounts are managed by your
                system administrator.
              </p>
            </div>
          </section>
        </div>
      </PageContainer>
    </main>
  );
}