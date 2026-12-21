import type {
  ProjectStatus,
  ProjectType,
  Role,
} from "@/generated/prisma/enums";

export type ProjectListItem = {
  id: string;
  name: string;
  type: ProjectType;
  location: string;
  status: ProjectStatus;
  floors: number;
  startDate: string;
  endDate: string;
  clientName: string | null;
  managerName: string | null;
  memberCount: number;
  taskCount: number;
  progressPercent: number;
};

export type ProjectDetails = {
  id: string;
  name: string;
  type: ProjectType;
  location: string;
  floors: number;
  coveredArea: number;
  units: number | null;
  startDate: string;
  endDate: string;
  status: ProjectStatus;
  clientId: string | null;
  clientName: string | null;
  managerId: string | null;
  managerName: string | null;
  createdByName: string;
};

export type ProjectMemberItem = {
  userId: string;
  firstName: string;
  lastName: string;
  email: string;
  role: Role;
  isActive: boolean;
  addedAt: string;
  isClient: boolean;
  isProjectManager: boolean;
};

export type UserOption = {
  id: string;
  name: string;
  role: Role;
};

export type RequirementItem = {
  id: string;
  room: string;
  length: number | null;
  width: number | null;
  specification: string;
  revision: number;
  updatedAt: string;
};

export type ProjectAccessItem = {
  id: string;
  name: string;
  status: ProjectStatus;
  location: string;
  clientName: string | null;
  managerName: string | null;
  createdByName: string;
  memberCount: number;
};

/* Everything the project membership screens need. Used by both
   Administration -> Project Access and the project's own Members page. */

export type ProjectMembersData = {
  project: {
    id: string;
    name: string;
    managerId: string | null;
    managerName: string | null;
  };
  members: ProjectMemberItem[];
  availableUsers: UserOption[];
  managerOptions: UserOption[];
};
