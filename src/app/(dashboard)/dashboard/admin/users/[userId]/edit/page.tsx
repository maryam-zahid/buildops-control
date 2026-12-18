import { Suspense } from "react";
import { notFound } from "next/navigation";
import { requirePageAllPermissions } from "@/lib/permissions";
import { Permission } from "@/constants/permissions";
import { getUserById } from "@/services/users.service";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";

import Card from "@/components/ui/card";
import EditUserForm from "@/components/users/edit-user-form";

type EditUserPageProps = {
  params: Promise<{
    userId: string;
  }>;
};

async function EditUserContent({
  params,
}: EditUserPageProps) {
  // Verify administrator access

const admin = await requirePageAllPermissions([
  Permission.USER_VIEW,
  Permission.USER_UPDATE,
  Permission.USER_ASSIGN_ROLE,
]);
  // Retrieve dynamic route parameter

  const { userId } = await params;

  // Retrieve selected user

  const user = await getUserById(userId);

  // Handle invalid user ID

  if (!user) {
    notFound();
  }

  return (
    <>
      <PageHeader
        title="Edit User"
        description="Update personal information and assigned system role."
        backHref="/dashboard/admin/users"
        backLabel="Back to User Management"
      />

      <EditUserForm
        key={user.id}
        user={user}
        isCurrentUser={admin.id === user.id}
      />
    </>
  );
}

function EditUserLoading() {
  return (
    <Card>
      <p
        role="status"
        className="app-description"
      >
        Loading user information...
      </p>
    </Card>
  );
}

export default function EditUserPage({
  params,
}: EditUserPageProps) {
  return (
    <main className="bg-background">
      <PageContainer size="form">
        <Suspense fallback={<EditUserLoading />}>
          <EditUserContent params={params} />
        </Suspense>
      </PageContainer>
    </main>
  );
}