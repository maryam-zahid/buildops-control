import "server-only";

import { redirect } from "next/navigation";

import { Permission } from "@/constants/permissions";
import { requirePageProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";

/* Page guard for BOQ screens: project member with COST_VIEW (PM,
   supervisor, procurement) or BOQ_APPROVE (client). */
export async function requireBoqPage(projectId: string) {
  const user = await requirePageProjectAccess(projectId, Permission.PROJECT_VIEW);
  const permissions = await getEffectivePermissions(user.role);

  if (!permissions.includes(Permission.COST_VIEW) && !permissions.includes(Permission.BOQ_APPROVE)) {
    redirect("/access-denied");
  }

  return { user, permissions };
}
