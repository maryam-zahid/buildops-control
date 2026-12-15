import "server-only";

import { Role } from "@/generated/prisma/enums";
import { requireUser, requirePageUser } from "@/lib/auth";
import { redirect } from "next/navigation";

export async function requireRole(
  allowedRoles: readonly Role[]
) {
  const user = await requireUser();

  if (!allowedRoles.includes(user.role)) {
    throw new Error("Forbidden: Insufficient permissions.");
  }

  return user;
}

export async function requirePageRole(
  allowedRoles: readonly Role[]
) {
  const user = await requirePageUser();

  if (!allowedRoles.includes(user.role)) {
    redirect("/access-denied");
  }

  return user;
}

export async function requireAdmin() {
  return requireRole([Role.SYSTEM_ADMIN]);
}

export async function requireAdminPage() {
  return requirePageRole([Role.SYSTEM_ADMIN]);
}