import { Suspense } from "react";

import { requireAdminPage } from "@/lib/permissions";

import CreateUserForm from "@/components/users/create-user-form";

import PageContainer from "@/components/layout/page-container";
import PageHeader from "@/components/layout/page-header";
import Card from "@/components/ui/card";

async function CreateUserContent() {
  await requireAdminPage();

  return (
    <>
      <PageHeader
        title="Create New User"
        description="Provision a new BuildOps Control account and assign its system role."
        backHref="/dashboard/admin/users"
        backLabel="Back to User Management"
      />

      <CreateUserForm />
    </>
  );
}

function CreateUserLoading() {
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
          Verifying administrator permissions...
        </p>
      </div>
    </Card>
  );
}

export default function CreateUserPage() {
  return (
    <main className="min-h-dvh bg-background">
      <PageContainer size="form">
        <Suspense fallback={<CreateUserLoading />}>
          <CreateUserContent />
        </Suspense>
      </PageContainer>
    </main>
  );
}