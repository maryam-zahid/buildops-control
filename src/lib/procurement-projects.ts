import "server-only";

import { getProjects } from "@/services/projects.service";

/* Projects the current user can see, for the procurement project
   picker, and the selected one from the ?project= search parameter.
   Project access stays enforced by getProjects (membership scope). */

export type ProjectOption = { id: string; name: string };

export async function loadProcurementProjects(requestedId: string | undefined) {
  const projects: ProjectOption[] = (await getProjects()).map((project) => ({
    id: project.id,
    name: project.name,
  }));

  const selected = projects.find((project) => project.id === requestedId) ?? projects[0] ?? null;

  return { projects, selected };
}
