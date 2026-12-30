import { Role } from "@/generated/prisma/enums";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/file-storage";
import { hasProjectAccess } from "@/lib/project-access";
import { hasEffectivePermission } from "@/lib/permission-resolver";

import { Permission } from "@/constants/permissions";

/* ========================================
   GUARDED DELAY PHOTO DOWNLOAD (Module 9)
   Served only to the person who uploaded the photo, or to project
   members who can view delays (administrators see every project).
   The client's delay summary never shows photos.
======================================== */

type RouteContext = {
  params: Promise<{ photoId: string }>;
};

export async function GET(_request: Request, { params }: RouteContext) {
  const user = await getCurrentUser();

  if (!user || !user.isActive) {
    return new Response("Unauthorized", { status: 401 });
  }

  const { photoId } = await params;

  const photo = await prisma.delayPhoto.findUnique({
    where: { id: photoId },
    select: {
      storageKey: true,
      mimeType: true,
      fileName: true,
      uploadedById: true,
      delay: { select: { projectId: true } },
    },
  });

  if (!photo) {
    return new Response("Not found", { status: 404 });
  }

  const allowed =
    photo.uploadedById === user.id ||
    ((await hasEffectivePermission(user.role, Permission.DELAY_VIEW)) &&
      (user.role === Role.SYSTEM_ADMIN || (await hasProjectAccess(user, photo.delay.projectId))));

  if (!allowed) {
    return new Response("Forbidden", { status: 403 });
  }

  try {
    const file = await getStorage().read(photo.storageKey);

    return new Response(new Uint8Array(file), {
      headers: {
        "Content-Type": photo.mimeType,
        "Content-Disposition": `inline; filename="${encodeURIComponent(photo.fileName)}"`,
        "Cache-Control": "private, max-age=300",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch {
    return new Response("File unavailable", { status: 404 });
  }
}
