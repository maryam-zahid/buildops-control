import { Suspense } from "react";

import {
  Permission,
} from "@/constants/permissions";

import {
  requirePagePermission,
} from "@/lib/permissions";

import {
  getPermissionMatrix,
} from "@/services/permissions.service";

import PageContainer from "@/components/layout/page-container";

import PageHeader from "@/components/layout/page-header";

import PermissionManagement from "@/components/permissions/permission-management";

/* ========================================
   PAGE CONTENT
======================================== */

async function PermissionsContent() {
  await requirePagePermission(
    Permission.PERMISSION_VIEW
  );

  const matrix = await getPermissionMatrix();

  return (
    <>

      <PageHeader
        title="Permission Management"
        description="Review and manage system role permissions and security boundaries."
        backHref="/dashboard/admin"
        backLabel="Back to Administration"
      />

      <PermissionManagement
        matrix={matrix}
      />

    </>
  );
}

/* ========================================
   LOADING STATE
======================================== */

function PermissionsLoading() {
  return (
    <div
      role="status"
      className="app-card p-6 text-sm text-muted"
    >
      Loading role permissions...
    </div>
  );
}

/* ========================================
   PAGE
======================================== */

export default function PermissionsPage() {
  return (
    <main>

      <PageContainer>

        <Suspense
          fallback={<PermissionsLoading />}
        >
          <PermissionsContent />
        </Suspense>

      </PageContainer>

    </main>
  );
}