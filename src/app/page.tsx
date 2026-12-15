import PublicNavbar from "@/components/layout/public-navbar";
import PageContainer from "@/components/layout/page-container";

import Card from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";

const features = [
  {
    title: "Project Planning",
    description:
      "Organize construction projects, phases, tasks, schedules and responsibilities.",
  },
  {
    title: "Site Execution",
    description:
      "Coordinate site activities, assigned work, daily reporting and progress evidence.",
  },
  {
    title: "Project Control",
    description:
      "Monitor verified progress, task readiness, resources and project delays.",
  },
];

export default function HomePage() {
  return (
    <main className="flex min-h-dvh flex-col bg-background">
      <PublicNavbar />

      {/* Hero section */}

      <section className="flex flex-1 items-center">
        <PageContainer>
          <div className="py-6 text-center tablet:py-8 desktop:py-10 wide:py-12">
            <p className="mb-4 text-xs font-semibold tracking-wider text-primary tablet:text-sm">
              CONSTRUCTION PROJECT MANAGEMENT
            </p>

            <h1 className="mx-auto max-w-5xl text-4xl font-bold tracking-tight tablet:text-5xl desktop:text-6xl wide:text-7xl">
              Plan. Execute.

              <span className="block text-primary">
                Control.
              </span>
            </h1>

            <p className="mx-auto mt-5 max-w-2xl text-base leading-relaxed text-muted tablet:text-lg">
              An integrated construction site
              management and control system with
              explainable task readiness and
              delay traceability.
            </p>

            <div className="mt-7 flex flex-col justify-center gap-3 tablet:flex-row">
              <LinkButton
                href="/sign-in"
                size="large"
              >
                Access Workspace
              </LinkButton>

              <LinkButton
                href="/dashboard"
                variant="secondary"
                size="large"
              >
                Open Dashboard
              </LinkButton>
            </div>

            {/* Feature cards */}

            <div className="mt-10 grid grid-cols-1 gap-4 text-left tablet:grid-cols-2 tablet:gap-5 desktop:mt-12 desktop:grid-cols-3 desktop:gap-6">
              {features.map((feature) => (
                <Card
                  key={feature.title}
                  className="space-y-3 transition-colors hover:border-primary/50"
                >
                  <h2 className="app-section-title">
                    {feature.title}
                  </h2>

                  <p className="app-description">
                    {feature.description}
                  </p>
                </Card>
              ))}
            </div>
          </div>
        </PageContainer>
      </section>

      {/* Footer */}

      <footer className="border-t border-border">
        <PageContainer spacing="compact">
          <div className="flex flex-col gap-2 text-center text-xs text-muted tablet:flex-row tablet:justify-between tablet:text-left">
            <p>BuildOps Control</p>

            <p>
              Project foundation — Development environment
            </p>
          </div>
        </PageContainer>
      </footer>
    </main>
  );
}