import "server-only";

import PageHeader from "@/components/layout/page-header";

import DashboardWelcome from "./dashboard-welcome";
import DashboardAccount from "./dashboard-account";
import DashboardStatCard from "./dashboard-stat-card";
import DashboardFeatureCard from "./dashboard-feature-card";

import { getUsers } from "@/services/users.service";

import {
  Permission,
} from "@/constants/permissions";

import {
  getEffectivePermissions,
} from "@/lib/permission-resolver";

import type {
  DashboardProps,
  DashboardStatistic,
} from "@/types/dashboard.types";

export default async function AdminDashboard({
  user,
}: DashboardProps) {
  const permissions = await getEffectivePermissions(
  user.role
);

const canViewUsers = permissions.includes(
  Permission.USER_VIEW
);

const canCreateUsers = [
  Permission.USER_CREATE,
  Permission.USER_ASSIGN_ROLE,
].every((permission) =>
  permissions.includes(permission)
);

const canViewAudit = permissions.includes(
  Permission.AUDIT_VIEW
);

const canViewAdministration = permissions.includes(
  Permission.ADMINISTRATION_VIEW
);

const canViewPermissions = permissions.includes(
  Permission.PERMISSION_VIEW
);

const canManageProjectAccess = permissions.includes(
  Permission.PROJECT_MEMBER_MANAGE
);
  const users = canViewUsers
    ? await getUsers()
    : [];

  const activeUsers = users.filter(
    (account) => account.isActive
  ).length;

  const statistics: DashboardStatistic[] = [
    {
      label: "Total Users",
      value: users.length,
      description: "Registered system accounts",
    },
    {
      label: "Active Users",
      value: activeUsers,
      description: "Enabled application accounts",
      tone: "success",
    },
    {
      label: "Inactive Users",
      value: users.length - activeUsers,
      description: "Disabled application accounts",
      tone: "danger",
    },
  ];

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="System Administrator Dashboard"
        description="Manage system accounts, permissions and administrative operations."
      />

      <DashboardWelcome
        user={user}
        description="Monitor system activity and manage access to BuildOps Control."
      />

      {canViewUsers && (
        <section className="space-y-4">
          <h2 className="app-section-title">
            System Overview
          </h2>

          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3 desktop:gap-6">
            {statistics.map((statistic) => (
              <DashboardStatCard
                key={statistic.label}
                {...statistic}
              />
            ))}
          </div>
        </section>
      )}

      <section className="space-y-4">
        <h2 className="app-section-title">
          Administration Workspace
        </h2>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:gap-6">
          {canViewAdministration && (
            <DashboardFeatureCard
              title="System Administration"
              description="Access the administration workspace and system overview."
              href="/dashboard/admin"
              actionLabel="Open Administration"
            />
          )}

          {canViewUsers && (
            <DashboardFeatureCard
              title="User Management"
              description="View system accounts and manage authorized user operations."
              href="/dashboard/admin/users"
              actionLabel="Manage Users"
            />
          )}

          {canCreateUsers && (
            <DashboardFeatureCard
              title="Create User"
              description="Register new application accounts and assign system roles."
              href="/dashboard/admin/users/create"
              actionLabel="Create User"
            />
          )}

        {canViewAudit && (
  <DashboardFeatureCard
    title="Audit Logs"
    description="Review administrative activities and recorded system events."
    href="/dashboard/admin/audit-logs"
    actionLabel="View Audit Logs"
  />
)}

{canViewPermissions && (
  <DashboardFeatureCard
    title="Permission Management"
    description="Review system role permissions and manage authorized permission overrides."
    href="/dashboard/admin/permissions"
    actionLabel="Manage Permissions"
  />
)}

{canManageProjectAccess && (
  <DashboardFeatureCard
    title="Project Access"
    description="Create projects, assign Project Managers and manage project members."
    href="/dashboard/admin/projects"
    actionLabel="Manage Project Access"
  />
)}

        </div>
      </section>

      <section className="space-y-4">
        <h2 className="app-section-title">
          Upcoming Features
        </h2>

        <div className="app-grid">
          <DashboardFeatureCard
            title="Project Monitoring"
            description="Monitor construction project performance across the system."
          />

          <DashboardFeatureCard
            title="System Reports"
            description="Review administrative and project progress reports."
          />
        </div>
      </section>

      <DashboardAccount user={user} />
    </div>
  );
}