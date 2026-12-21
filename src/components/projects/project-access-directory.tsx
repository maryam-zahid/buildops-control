"use client";

import { useMemo, useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import StatusText from "@/components/ui/status-text";

import {
  projectStatusColors,
  projectStatusLabels,
} from "@/constants/project";

import type { ProjectAccessItem } from "@/types/project.types";

export default function ProjectAccessDirectory({
  projects,
}: {
  projects: ProjectAccessItem[];
}) {
  const [search, setSearch] = useState("");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter(
      (project) =>
        query === "" ||
        project.name.toLowerCase().includes(query) ||
        project.location.toLowerCase().includes(query) ||
        (project.clientName ?? "").toLowerCase().includes(query)
    );
  }, [projects, search]);

  return (
    <div className="min-w-0 space-y-5">
      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="app-section-title">Search Projects</h2>
          <p className="app-description">
            Find a project by name, location or client, then manage who can access it.
          </p>
        </div>

        <div className="space-y-2">
          <label htmlFor="project-search" className="app-label">
            Search Projects
          </label>
          <input
            id="project-search"
            type="search"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder="Search name, location or client"
            className="app-input"
          />
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p aria-live="polite" className="app-description">
            Showing {filtered.length} of {projects.length} projects
          </p>

          <Button
            type="button"
            variant="secondary"
            onClick={() => setSearch("")}
            disabled={search === ""}
          >
            Reset Search
          </Button>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? "No projects created" : "No matching projects found"}
          description={
            projects.length === 0
              ? "Create a project and assign its Project Manager to get started."
              : "Try a different search term."
          }
        />
      ) : (
        <>
          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filtered.map((project) => (
              <Card key={project.id} className="space-y-4">
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-lg font-semibold">
                    {project.name}
                  </h3>
                  <StatusText
                    label={projectStatusLabels[project.status]}
                    colorClass={projectStatusColors[project.status]}
                  />
                </div>

                <dl className="space-y-3">
                  <div>
                    <dt className="app-description">Location</dt>
                    <dd className="text-sm">{project.location}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Project Manager</dt>
                    <dd className="text-sm">{project.managerName ?? "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Client</dt>
                    <dd className="text-sm">{project.clientName ?? "Not assigned"}</dd>
                  </div>
                  <div>
                    <dt className="app-description">Members</dt>
                    <dd className="text-sm">{project.memberCount}</dd>
                  </div>
                </dl>

                <div className="border-t border-border pt-4">
                  <LinkButton
                    href={`/dashboard/admin/projects/${project.id}/members`}
                    size="small"
                    fullWidth
                  >
                    Manage Members
                  </LinkButton>
                </div>
              </Card>
            ))}
          </div>

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">Project</th>
                    <th scope="col" className="p-3">Location</th>
                    <th scope="col" className="p-3">Client</th>
                    <th scope="col" className="p-3">Project Manager</th>
                    <th scope="col" className="p-3">Members</th>
                    <th scope="col" className="p-3">Status</th>
                    <th scope="col" className="p-3">Actions</th>
                  </tr>
                </thead>

                <tbody>
                  {filtered.map((project) => (
                    <tr
                      key={project.id}
                      className="border-b border-border last:border-b-0 hover:bg-background/50"
                    >
                      <td className="p-3 font-medium">{project.name}</td>
                      <td className="p-3">{project.location}</td>
                      <td className="p-3">{project.clientName ?? "Not assigned"}</td>
                      <td className="p-3">{project.managerName ?? "Not assigned"}</td>
                      <td className="p-3 tabular-nums">{project.memberCount}</td>
                      <td className="p-3">
                        <StatusText
                          label={projectStatusLabels[project.status]}
                          colorClass={projectStatusColors[project.status]}
                        />
                      </td>
                      <td className="p-3">
                        <LinkButton
                          href={`/dashboard/admin/projects/${project.id}/members`}
                          size="small"
                        >
                          Manage Members
                        </LinkButton>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
