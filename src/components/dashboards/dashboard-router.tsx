import "server-only";

import { redirect } from "next/navigation";

import { Role } from "@/generated/prisma/enums";

import { Permission } from "@/constants/permissions";

import {
  requirePagePermission,
} from "@/lib/permissions";

import type {
  DashboardUser,
} from "@/types/dashboard.types";

import AdminDashboard from "./admin-dashboard";
import ProjectManagerDashboard from "./project-manager-dashboard";
import SiteSupervisorDashboard from "./site-supervisor-dashboard";
import WorkerDashboard from "./worker-dashboard";
import ProcurementDashboard from "./procurement-dashboard";
import ArchitectDashboard from "./architect-dashboard";
import ClientDashboard from "./client-dashboard";

export default async function DashboardRouter() {
  const user = await requirePagePermission(
    Permission.DASHBOARD_VIEW
  );

  const dashboardUser: DashboardUser = {
    firstName: user.firstName,
    lastName: user.lastName,
    email: user.email,
    role: user.role,
  };

  switch (user.role) {
    case Role.SYSTEM_ADMIN:
      return (
        <AdminDashboard user={dashboardUser} />
      );

    case Role.PROJECT_MANAGER:
      return (
        <ProjectManagerDashboard
          user={dashboardUser}
        />
      );

    case Role.SITE_SUPERVISOR:
      return (
        <SiteSupervisorDashboard
          user={dashboardUser}
        />
      );

    case Role.WORKER:
      return (
        <WorkerDashboard user={dashboardUser} />
      );

    case Role.PROCUREMENT_OFFICER:
      return (
        <ProcurementDashboard
          user={dashboardUser}
        />
      );

    case Role.ARCHITECT:
      return (
        <ArchitectDashboard user={dashboardUser} />
      );

    case Role.CLIENT:
      return (
        <ClientDashboard user={dashboardUser} />
      );

    default:
      redirect("/access-denied");
  }
}