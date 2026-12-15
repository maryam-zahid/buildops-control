import { Suspense } from "react";
import { UserButton } from "@clerk/nextjs";

import { requirePageUser } from "@/lib/auth";
import { Role } from "@/generated/prisma/enums";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";

import Card, {
  CardHeader,
} from "@/components/ui/card";

import { LinkButton } from "@/components/ui/button";

const roleLabels: Record<Role, string> = {
  SYSTEM_ADMIN: "System Administrator",
  PROJECT_MANAGER: "Project Manager",
  SITE_SUPERVISOR: "Site Supervisor",
  WORKER: "Worker",
  PROCUREMENT_OFFICER: "Procurement / Store Officer",
  ARCHITECT: "Architect",
  CLIENT: "Client",
};

async function DashboardContent() {
  const user = await requirePageUser();

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Dashboard"
        description="Your BuildOps Control workspace."
      />

      {/* Welcome section */}

      <Card className="space-y-3">
        <p className="text-sm font-semibold text-primary">
          {roleLabels[user.role]}
        </p>

        <h2 className="break-words text-2xl font-bold desktop:text-3xl">
          Welcome, {user.firstName} {user.lastName}
        </h2>

        <p className="app-description">
          Access your construction management
          workspace and available system features.
        </p>
      </Card>

      {/* Account information */}

      <Card>
        <CardHeader
          title="Your Account"
          description="Your registered application information."
        />

        <dl className="app-form-grid">
          <div className="space-y-1">
            <dt className="app-description">
              Full Name
            </dt>

            <dd className="break-words font-medium">
              {user.firstName} {user.lastName}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="app-description">
              Email Address
            </dt>

            <dd className="break-all font-medium">
              {user.email}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="app-description">
              Assigned Role
            </dt>

            <dd className="font-medium">
              {roleLabels[user.role]}
            </dd>
          </div>

          <div className="space-y-1">
            <dt className="app-description">
              Account Status
            </dt>

            <dd className="font-medium text-success">
              Active
            </dd>
          </div>
        </dl>
      </Card>

      {/* Role-based workspace */}

      <section className="space-y-4">
        <h2 className="app-section-title">
          Available Workspaces
        </h2>

        {user.role === Role.SYSTEM_ADMIN ? (
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:gap-6">
            <Card className="space-y-4">
              <CardHeader
                title="System Administration"
                description="Manage users and administrative operations."
              />

              <LinkButton href="/dashboard/admin">
                Open Administration
              </LinkButton>
            </Card>
          </div>
        ) : (
          <Card className="space-y-2">
            <h3 className="font-semibold">
              {roleLabels[user.role]} Workspace
            </h3>

            <p className="app-description">
              Your role-specific project features
              will become available as the relevant
              modules are implemented.
            </p>
          </Card>
        )}
      </section>
    </div>
  );
}

function DashboardLoading() {
  return (
    <Card>
      <p
        role="status"
        className="app-description"
      >
        Loading your workspace...
      </p>
    </Card>
  );
}

export default function DashboardPage() {
  return (
    <main className="min-h-dvh bg-background">
      <header className="border-b border-border bg-surface">
        <PageContainer className="py-4">
          <div className="flex min-w-0 items-center justify-between gap-4">
            <div className="min-w-0">
              <p className="text-lg font-bold text-primary tablet:text-xl">
                BuildOps Control
              </p>

              <p className="hidden text-xs text-muted tablet:block">
                Construction Management System
              </p>
            </div>

            <Suspense fallback={null}>
              <UserButton />
            </Suspense>
          </div>
        </PageContainer>
      </header>

      <PageContainer>
        <Suspense fallback={<DashboardLoading />}>
          <DashboardContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}