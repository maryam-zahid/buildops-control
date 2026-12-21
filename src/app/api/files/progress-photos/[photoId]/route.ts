import { Role } from "@/generated/prisma/enums";

import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getStorage } from "@/lib/file-storage";
import { hasProjectAccess } from "@/lib/project-access";
import { getEffectivePermissions } from "@/lib/permission-resolver";

import { Permission } from "@/constants/permissions";

/* ========================================
   GUARDED PROGRESS PHOTO DOWNLOAD
   Photos live outside public/ and are served only to:
   the worker who submitted them, or project members who can view
   or verify progress (administrators see every project).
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

  const photo = await prisma.progressPhoto.findUnique({
    where: { id: photoId },
    select: {
      storageKey: true,
      mimeType: true,
      fileName: true,
      report: {
        select: {
          workerId: true,
          task: { select: { projectId: true } },
        },
      },
    },
  });

  if (!photo) {
    return new Response("Not found", { status: 404 });
  }

  const isOwner = photo.report.workerId === user.id;

  let allowed = isOwner;

  if (!allowed) {
    const permissions = await getEffectivePermissions(user.role);

    const canViewProgress =
      permissions.includes(Permission.PROGRESS_VIEW) ||
      permissions.includes(Permission.PROGRESS_VERIFY) ||
      permissions.includes(Permission.TASK_VIEW);

    allowed =
      canViewProgress &&
      (user.role === Role.SYSTEM_ADMIN ||
        (await hasProjectAccess(user, photo.report.task.projectId)));
  }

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
