import { Suspense } from "react";

import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getUsers } from "@/services/users.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";

import Card, {
  CardHeader,
} from "@/components/ui/card";

import { LinkButton } from "@/components/ui/button";

async function AdminContent() {
const admin = await requirePagePermission(
  Permission.ADMINISTRATION_VIEW
);
  const users = await getUsers();

  const activeUsers = users.filter(
    (user) => user.isActive
  ).length;

  const inactiveUsers =
    users.length - activeUsers;

  const statistics = [
    {
      label: "Total Users",
      value: users.length,
      description: "Registered system accounts",
      color: "text-foreground",
    },
    {
      label: "Active Users",
      value: activeUsers,
      description: "Enabled application accounts",
      color: "text-success",
    },
    {
      label: "Inactive Users",
      value: inactiveUsers,
      description: "Disabled application accounts",
      color: "text-danger",
    },
  ];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="Administration Dashboard"
        description="Manage system users, permissions and administrative operations."
        backHref="/dashboard"
        backLabel="Back to Dashboard"
      />

      {/* Welcome section */}

      <Card className="space-y-3">
        <p className="text-sm font-medium text-primary">
          System Administrator
        </p>

        <h2 className="break-words text-xl font-bold tablet:text-2xl">
          Welcome, {admin.firstName} {admin.lastName}
        </h2>

        <p className="app-description">
          Monitor system activity and manage access
          to BuildOps Control from your
          administration workspace.
        </p>
      </Card>

      {/* Statistics */}

      <section className="space-y-4">
        <h2 className="app-section-title">
          System Overview
        </h2>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 tablet:gap-5 desktop:grid-cols-3 desktop:gap-6">
          {statistics.map((stat) => (
            <Card
              key={stat.label}
              className="space-y-3"
            >
              <p className="app-description">
                {stat.label}
              </p>

              <p
                className={`text-3xl font-bold tabular-nums wide:text-4xl ${stat.color}`}
              >
                {stat.value}
              </p>

              <p className="text-xs text-muted">
                {stat.description}
              </p>
            </Card>
          ))}
        </div>
      </section>

      {/* Available administrative modules */}

      <section className="space-y-4">
        <h2 className="app-section-title">
          Administration Modules
        </h2>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:gap-6">

          {/* User Management */}

          <Card className="flex flex-col">
            <CardHeader
              title="User Management"
              description="Create system accounts, view users and manage assigned roles."
            />

            <div className="mt-auto flex flex-col gap-3 tablet:flex-row tablet:flex-wrap">
              <LinkButton
                href="/dashboard/admin/users"
                variant="primary"
              >
                Manage Users
              </LinkButton>

              <LinkButton
                href="/dashboard/admin/users/create"
                variant="secondary"
              >
                Create User
              </LinkButton>
            </div>
          </Card>

          {/* Audit Logs */}

          <Card className="flex flex-col">
            <CardHeader
              title="Audit Logs"
              description="Review administrative activities, user account changes and recorded system events."
            />

            <div className="mt-auto flex flex-col gap-3 tablet:flex-row tablet:flex-wrap">
              <LinkButton
                href="/dashboard/admin/audit-logs"
                variant="primary"
              >
                View Audit Logs
              </LinkButton>

            </div>
          </Card>
{/* Permission Management */}

<Card className="flex flex-col">

  <CardHeader
    title="Permission Management"
    description="Review system role permissions, security boundaries and authorized permission overrides."
  />

  <div className="mt-auto flex flex-col gap-3 tablet:flex-row tablet:flex-wrap">

    <LinkButton
      href="/dashboard/admin/permissions"
      variant="primary"
    >
      Manage Permissions
    </LinkButton>

  </div>

</Card>

          {/* Project Access */}

          <Card className="flex flex-col">
            <CardHeader
              title="Project Access"
              description="Create projects, assign their Project Managers and members, and keep project records private to their members."
            />

            <div className="mt-auto flex flex-col gap-3 tablet:flex-row tablet:flex-wrap">
              <LinkButton
                href="/dashboard/admin/projects"
                variant="primary"
              >
                Manage Project Access
              </LinkButton>
            </div>
          </Card>
        </div>
      </section>

      {/* Planned functionality */}

      <section className="space-y-4">
        <h2 className="app-section-title">
          Upcoming Administration Features
        </h2>

        <div className="app-grid">
          {[
            {
              title: "Project Monitoring",
              description:
                "Monitor progress across construction projects.",
            },
            {
              title: "Reports",
              description:
                "Review project progress and administrative reports.",
            },
          ].map((feature) => (
            <Card
              key={feature.title}
              className="space-y-3"
            >
              <p className="text-xs font-medium text-muted">
                Planned
              </p>

              <h3 className="font-semibold">
                {feature.title}
              </h3>

              <p className="app-description">
                {feature.description}
              </p>
            </Card>
          ))}
        </div>
      </section>
    </div>
  );
}

function AdminLoading() {
  return (
    <Card>
      <div
        role="status"
        className="flex items-center gap-3"
      >
        <div
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-primary border-t-transparent"
        />

        <p className="app-description">
          Loading administration dashboard...
        </p>
      </div>
    </Card>
  );
}

export default function AdminPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<AdminLoading />}>
          <AdminContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}