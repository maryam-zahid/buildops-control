import "server-only";

import { auth } from "@clerk/nextjs/server";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";

export async function getCurrentUser() {
  const { userId } = await auth();

  if (!userId) {
    return null;
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
  });

  return user;
}

export async function requireUser() {
  const user = await getCurrentUser();

  if (!user || !user.isActive) {
    throw new Error("Unauthorized: Active account required.");
  }

  return user;
}

export async function requirePageUser() {
  const { userId } = await auth();

  if (!userId) {
    redirect("/sign-in");
  }

  const user = await prisma.user.findUnique({
    where: {
      clerkId: userId,
    },
  });

  if (!user || !user.isActive) {
    redirect("/access-denied");
  }

  return user;
}