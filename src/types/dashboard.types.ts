import type { Role } from "@/generated/prisma/enums";

export type DashboardUser = {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
};