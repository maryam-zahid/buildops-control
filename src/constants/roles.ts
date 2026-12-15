import { Role } from "@/generated/prisma/enums";

export const roleLabels: Record<Role, string> = {
  SYSTEM_ADMIN: "System Administrator",
  PROJECT_MANAGER: "Project Manager",
  SITE_SUPERVISOR: "Site Supervisor",
  WORKER: "Worker",
  PROCUREMENT_OFFICER: "Procurement / Store Officer",
  ARCHITECT: "Architect",
  CLIENT: "Client",
};

export const roleOptions = Object.values(Role).map(
  (role) => ({
    value: role,
    label: roleLabels[role],
  })
);