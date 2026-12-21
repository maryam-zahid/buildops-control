import type { Role } from "@/generated/prisma/enums";

export type DashboardUser = {
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
};

export type DashboardProps = {
  user: DashboardUser;
};

export type DashboardFeature = {
  title: string;
  description: string;
  href?: string;
  actionLabel?: string;
};

export type DashboardStatistic = {
  label: string;
  value: number | string;
  description: string;
  tone?: "default" | "success" | "danger" | "warning";
};