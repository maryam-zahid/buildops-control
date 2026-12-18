import { Suspense } from "react";


import { requirePagePermission } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getUsers } from "@/services/users.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";

import Card from "@/components/ui/card";
import { LinkButton } from "@/components/ui/button";

import UsersDirectory from "@/components/users/users-directory";

async function UsersContent() {
const admin = await requirePagePermission(
  Permission.USER_VIEW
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
      color: "text-foreground",
    },
    {
      label: "Active Users",
      value: activeUsers,
      color: "text-success",
    },
    {
      label: "Inactive Users",
      value: inactiveUsers,
      color: "text-danger",
    },
  ];

  const directoryUsers = users.map((user) => ({
    id: user.id,
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    phoneNumber: user.phoneNumber,
    role: user.role,
    isActive: user.isActive,
  }));

  return (
    <div className="space-y-6 desktop:space-y-8">
      <PageHeader
        title="User Management"
        description="Manage registered users, assigned roles and account access."
        backHref="/dashboard/admin"
        backLabel="Back to Administration"
        actions={
          <LinkButton href="/dashboard/admin/users/create">
            Create User
          </LinkButton>
        }
      />

      {/* System-wide user statistics */}

      <section
        aria-label="User statistics"
        className="grid grid-cols-1 gap-4 tablet:grid-cols-2 tablet:gap-5 desktop:grid-cols-3 desktop:gap-6"
      >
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
          </Card>
        ))}
      </section>

      {/* Searchable user directory */}

<UsersDirectory
  users={directoryUsers}
  currentUserId={admin.id}
/>
    </div>
  );
}

function UsersLoading() {
  return (
    <Card>
      <p
        role="status"
        className="app-description"
      >
        Loading user management...
      </p>
    </Card>
  );
}

export default function UsersPage() {
  return (
    <main className="bg-background">
      <PageContainer>
        <Suspense fallback={<UsersLoading />}>
          <UsersContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}