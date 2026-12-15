import "server-only";

import { clerkClient } from "@clerk/nextjs/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/permissions";
import { createUserSchema } from "@/validations/user.schema";
import { createAuditLog } from "@/services/audit.service";

export async function getUsers() {
  await requireAdmin();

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
  const admin = await requireAdmin();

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