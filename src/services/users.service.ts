import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";

import {
  requirePermission,
  requireAllPermissions,
} from "@/lib/permissions";

import { Permission } from "@/constants/permissions";

import {
  createUserSchema,
  updateUserSchema,
  updateUserStatusSchema,
} from "@/validations/user.schema";

import { Role } from "@/generated/prisma/enums";
import { createAuditLog } from "@/services/audit.service";

export async function getUsers() {
  await requirePermission(Permission.USER_VIEW);

  return prisma.user.findMany({
   select: {
  id: true,
  firstName: true,
  lastName: true,
  email: true,
  phoneNumber: true,
  role: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
},
    orderBy: {
      createdAt: "desc",
    },
  });
}

export async function createUser(input: unknown) {
  // 1. Verify administrator permissions
  const admin = await requireAllPermissions([
  Permission.USER_CREATE,
  Permission.USER_ASSIGN_ROLE,
]);

  // 2. Validate incoming data
  const data = createUserSchema.parse(input);

  // 3. Check whether email already exists
  const existingUser = await prisma.user.findUnique({
    where: {
      email: data.email,
    },
  });

  if (existingUser) {
    throw new Error(
      "A user with this email already exists."
    );
  }

  // 4. Initialize Clerk backend client
  const clerk = await clerkClient();

  // 5. Create authentication account in Clerk
  const clerkUser = await clerk.users.createUser({
    firstName: data.firstName,
    lastName: data.lastName,
    emailAddress: [data.email],
    password: data.password,
  });

  try {
    // 6. Create database user and audit log
    const user = await prisma.$transaction(async (tx) => {
  const newUser = await tx.user.create({
  data: {
    clerkId: clerkUser.id,
    firstName: data.firstName,
    lastName: data.lastName,
    email: data.email,
    phoneNumber: data.phoneNumber,
    role: data.role,
    isActive: true,
  },
});

      await createAuditLog(
        {
          actorId: admin.id,
          action: "USER_CREATED",
          entityType: "User",
          entityId: newUser.id,
          description: `Created user ${newUser.firstName} ${newUser.lastName}.`,
          metadata: {
            role: newUser.role,
          },
        },
        tx
      );

      return newUser;
    });

    return user;
  } catch (error) {
    // 7. Attempt to remove orphan Clerk account
    try {
      await clerk.users.deleteUser(clerkUser.id);
    } catch {
      console.error(
        "Clerk account cleanup failed:",
        clerkUser.id
      );
    }

    throw error;
  }
}
export async function getUserById(userId: string) {
  await requirePermission(Permission.USER_VIEW);

  return prisma.user.findUnique({
    where: {
      id: userId,
    },

    select: {
      id: true,
      firstName: true,
      lastName: true,
      email: true,
      phoneNumber: true,
      role: true,
      isActive: true,
    },
  });
}
export class UserManagementError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UserManagementError";
  }
}
export async function updateUser(
  userId: string,
  input: unknown
) {
  // 1. Verify administrator permissions

const admin = await requireAllPermissions([
  Permission.USER_UPDATE,
  Permission.USER_ASSIGN_ROLE,
]);
  // 2. Validate submitted information

  const data = updateUserSchema.parse(input);

  // 3. Update database and audit log together

  const result = await prisma.$transaction(
    async (tx) => {
      const currentAdmin = await tx.user.findUnique({
        where: {
          id: admin.id,
        },
      });

      if (
        !currentAdmin ||
        !currentAdmin.isActive ||
        currentAdmin.role !== Role.SYSTEM_ADMIN
      ) {
        throw new UserManagementError(
          "Administrator permissions are required."
        );
      }

      // Retrieve existing user

      const existingUser = await tx.user.findUnique({
        where: {
          id: userId,
        },
      });

      if (!existingUser) {
        throw new UserManagementError(
          "User not found."
        );
      }

      // Prevent changing your own role

      if (
        existingUser.id === admin.id &&
        existingUser.role !== data.role
      ) {
        throw new UserManagementError(
          "You cannot change your own assigned role."
        );
      }

      // Protect the last active administrator

      if (
        existingUser.role === Role.SYSTEM_ADMIN &&
        existingUser.isActive &&
        data.role !== Role.SYSTEM_ADMIN
      ) {
        const activeAdminCount =
          await tx.user.count({
            where: {
              role: Role.SYSTEM_ADMIN,
              isActive: true,
            },
          });

        if (activeAdminCount <= 1) {
          throw new UserManagementError(
            "The last active administrator cannot be demoted."
          );
        }
      }

      // Project roles carry project responsibilities. A role change must not
      // leave a project without its manager, or give a project two managers.

      if (existingUser.role !== data.role) {
        const memberships = await tx.projectMember.count({
          where: { userId: existingUser.id },
        });

        if (memberships > 0) {
          throw new UserManagementError(
            existingUser.role === Role.PROJECT_MANAGER
              ? "This Project Manager is assigned to projects. Reassign those projects before changing the role."
              : "This user is a member of projects. Remove them from those projects before changing the role."
          );
        }
      }

      // Identify changed fields

      const changedFields: string[] = [];

      if (
        existingUser.firstName !== data.firstName
      ) {
        changedFields.push("firstName");
      }

      if (
        existingUser.lastName !== data.lastName
      ) {
        changedFields.push("lastName");
      }

      if (
        existingUser.phoneNumber !== data.phoneNumber
      ) {
        changedFields.push("phoneNumber");
      }

      if (existingUser.role !== data.role) {
        changedFields.push("role");
      }

      // Avoid unnecessary updates

      if (changedFields.length === 0) {
        return {
          user: existingUser,
          changed: false,
        };
      }

      // Update database user

      const updatedUser = await tx.user.update({
        where: {
          id: userId,
        },

        data: {
          firstName: data.firstName,
          lastName: data.lastName,
          phoneNumber: data.phoneNumber,
          role: data.role,
        },
      });

      // Record administrative activity

      await createAuditLog(
        {
          actorId: admin.id,
          action: "USER_UPDATED",
          entityType: "User",
          entityId: updatedUser.id,

          description:
            `Updated user ${updatedUser.firstName} ${updatedUser.lastName}.`,

          metadata: {
            changedFields,

            previousRole: existingUser.role,
            newRole: updatedUser.role,
          },
        },
        tx
      );

      return {
        user: updatedUser,
        changed: true,
      };
    },

    {
      isolationLevel: "Serializable",
    }
  );

  // 4. Synchronize display names with Clerk

  let identitySyncPending = false;

  try {
    const clerk = await clerkClient();

    await clerk.users.updateUser(
      result.user.clerkId,
      {
        firstName: result.user.firstName,
        lastName: result.user.lastName,
      }
    );
  } catch (error) {
    identitySyncPending = true;

    console.error(
      "Clerk name synchronization failed:",
      result.user.id,
      error instanceof Error
        ? error.name
        : "Unknown error"
    );
  }

  return {
    changed: result.changed,
    identitySyncPending,
  };
}
export async function updateUserStatus(
  input: unknown
) {
  // 1. Verify administrator permissions

const admin = await requirePermission(
  Permission.USER_CHANGE_STATUS
);
  // 2. Validate submitted information

  const data = updateUserStatusSchema.parse(input);

  // 3. Prevent self-deactivation

  if (
    admin.id === data.userId &&
    !data.isActive
  ) {
    throw new UserManagementError(
      "You cannot deactivate your own account."
    );
  }

  const clerk = await clerkClient();

  // 4. Retrieve target user

  const targetUser = await prisma.user.findUnique({
    where: {
      id: data.userId,
    },
  });

  if (!targetUser) {
    throw new UserManagementError(
      "User not found."
    );
  }

  // 5. Restore Clerk access before activating
  //    the application account

  if (data.isActive) {
    try {
      await clerk.users.unbanUser(
        targetUser.clerkId
      );
    } catch {
      throw new UserManagementError(
        "Unable to restore Clerk account access. Please try again."
      );
    }
  }

  // 6. Update database status and audit log

  const result = await prisma.$transaction(
    async (tx) => {
      const currentAdmin =
        await tx.user.findUnique({
          where: {
            id: admin.id,
          },
        });

      if (
        !currentAdmin ||
        !currentAdmin.isActive ||
        currentAdmin.role !== Role.SYSTEM_ADMIN
      ) {
        throw new UserManagementError(
          "Administrator permissions are required."
        );
      }

      const existingUser =
        await tx.user.findUnique({
          where: {
            id: data.userId,
          },
        });

      if (!existingUser) {
        throw new UserManagementError(
          "User not found."
        );
      }

      // Protect the administrator's own account

      if (
        existingUser.id === admin.id &&
        !data.isActive
      ) {
        throw new UserManagementError(
          "You cannot deactivate your own account."
        );
      }

      // Protect the last active administrator

      if (
        existingUser.role === Role.SYSTEM_ADMIN &&
        existingUser.isActive &&
        !data.isActive
      ) {
        const activeAdminCount =
          await tx.user.count({
            where: {
              role: Role.SYSTEM_ADMIN,
              isActive: true,
            },
          });

        if (activeAdminCount <= 1) {
          throw new UserManagementError(
            "The last active administrator cannot be deactivated."
          );
        }
      }

      // Avoid duplicate database updates

      if (
        existingUser.isActive === data.isActive
      ) {
        return {
          user: existingUser,
          changed: false,
        };
      }

      const updatedUser = await tx.user.update({
        where: {
          id: data.userId,
        },

        data: {
          isActive: data.isActive,
        },
      });

      // Record administrative activity

      await createAuditLog(
        {
          actorId: admin.id,

          action: data.isActive
            ? "USER_ACTIVATED"
            : "USER_DEACTIVATED",

          entityType: "User",

          entityId: updatedUser.id,

          description: `${
            data.isActive
              ? "Activated"
              : "Deactivated"
          } user ${updatedUser.firstName} ${updatedUser.lastName}.`,

          metadata: {
            previousStatus:
              existingUser.isActive,

            newStatus:
              updatedUser.isActive,

            role: updatedUser.role,
          },
        },
        tx
      );

      return {
        user: updatedUser,
        changed: true,
      };
    },

    {
      isolationLevel: "Serializable",
    }
  );

  // 7. Restrict Clerk access after database
  //    deactivation has succeeded

  let identitySyncPending = false;

  if (!data.isActive) {
    try {
      await clerk.users.banUser(
        result.user.clerkId
      );
    } catch (error) {
      identitySyncPending = true;

      console.error(
        "Clerk account ban failed:",
        result.user.id,
        error instanceof Error
          ? error.name
          : "Unknown error"
      );
    }
  }

  return {
    changed: result.changed,
    isActive: result.user.isActive,
    identitySyncPending,
  };
}