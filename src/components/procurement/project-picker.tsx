"use client";

import { usePathname, useRouter } from "next/navigation";

import type { ProjectOption } from "@/lib/procurement-projects";

/* Chooses the project shown on procurement screens (?project=). */

export default function ProjectPicker({
  projects,
  selectedId,
}: {
  projects: ProjectOption[];
  selectedId: string;
}) {
  const router = useRouter();
  const pathname = usePathname();

  return (
    <div className="min-w-0 space-y-2 tablet:max-w-md">
      <label htmlFor="procurement-project" className="app-label">
        Project
      </label>
      <select
        id="procurement-project"
        value={selectedId}
        onChange={(event) => router.replace(`${pathname}?project=${event.target.value}`)}
        className="app-input"
      >
        {projects.map((project) => (
          <option key={project.id} value={project.id}>
            {project.name}
          </option>
        ))}
      </select>
    </div>
  );
}
