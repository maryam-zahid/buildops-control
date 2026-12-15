import type { Role } from "@/generated/prisma/enums";

export type UserListItem = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phoneNumber: string | null;
  role: Role;
  isActive: boolean;
};

export type UserRoleFilter = Role | "ALL";

export type UserStatusFilter =
  | "ALL"
  | "ACTIVE"
  | "INACTIVE";