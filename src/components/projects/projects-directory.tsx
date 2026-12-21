"use client";

import { useMemo, useState } from "react";

import Button, { LinkButton } from "@/components/ui/button";
import Card from "@/components/ui/card";
import EmptyState from "@/components/ui/empty-state";
import ProgressBar from "@/components/ui/progress-bar";
import StatusText from "@/components/ui/status-text";

import {
  formatDate,
  projectStatusColors,
  projectStatusLabels,
  projectStatusOptions,
  projectTypeLabels,
  formatPercent,
} from "@/constants/project";

import type { ProjectStatus } from "@/generated/prisma/enums";
import type { ProjectListItem } from "@/types/project.types";

type ProjectsDirectoryProps = {
  projects: ProjectListItem[];
  canCreate: boolean;
};

export default function ProjectsDirectory({
  projects,
  canCreate,
}: ProjectsDirectoryProps) {
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState<ProjectStatus | "ALL">("ALL");

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();

    return projects.filter((project) => {
      const matchesSearch =
        query === "" ||
        project.name.toLowerCase().includes(query) ||
        project.location.toLowerCase().includes(query) ||
        (project.clientName ?? "").toLowerCase().includes(query);

      const matchesStatus =
        statusFilter === "ALL" || project.status === statusFilter;

      return matchesSearch && matchesStatus;
    });
  }, [projects, search, statusFilter]);

  const hasFilters = search !== "" || statusFilter !== "ALL";

  function resetFilters() {
    setSearch("");
    setStatusFilter("ALL");
  }

  return (
    <div className="min-w-0 space-y-5">
      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="app-section-title">Search and Filter</h2>
          <p className="app-description">
            Find projects by name, location, client or status.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-3">
          <div className="min-w-0 space-y-2 desktop:col-span-2">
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

          <div className="min-w-0 space-y-2">
            <label htmlFor="status-filter" className="app-label">
              Status
            </label>
            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(event.target.value as ProjectStatus | "ALL")
              }
              className="app-input"
            >
              <option value="ALL">All Statuses</option>
              {projectStatusOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p aria-live="polite" className="app-description">
            Showing {filtered.length} of {projects.length} projects
          </p>

          <Button
            type="button"
            variant="secondary"
            onClick={resetFilters}
            disabled={!hasFilters}
          >
            Reset Filters
          </Button>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          title={projects.length === 0 ? "No projects yet" : "No matching projects found"}
          description={
            projects.length === 0
              ? canCreate
                ? "Create your first construction project to start planning."
                : "You have not been assigned to a project yet. Contact the administrator."
              : "Try changing your search or selected filters."
          }
          action={
            projects.length === 0 && canCreate ? (
              <LinkButton href="/dashboard/projects/create">Create Project</LinkButton>
            ) : hasFilters ? (
              <Button variant="secondary" onClick={resetFilters}>
                Clear Filters
              </Button>
            ) : undefined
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
                    <dt className="app-description">Type and Floors</dt>
                    <dd className="text-sm">
                      {projectTypeLabels[project.type]} · {project.floors} floors
                    </dd>
                  </div>
                  <div>
                    <dt className="app-description">Schedule</dt>
                    <dd className="text-sm">
                      {formatDate(project.startDate)} – {formatDate(project.endDate)}
                    </dd>
                  </div>
                </dl>

                <ProgressBar value={project.progressPercent} label="Verified progress" />

                <div className="border-t border-border pt-4">
                  <LinkButton href={`/dashboard/projects/${project.id}`} size="small" fullWidth>
                    Open Project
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
                    <th scope="col" className="p-3">Schedule</th>
                    <th scope="col" className="p-3">Tasks</th>
                    <th scope="col" className="p-3">Verified Progress</th>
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
                      <td className="whitespace-nowrap p-3">
                        {formatDate(project.startDate)} – {formatDate(project.endDate)}
                      </td>
                      <td className="p-3 tabular-nums">{project.taskCount}</td>
                      <td className="min-w-40 p-3">
                        <ProgressBar
                          value={project.progressPercent}
                          label={`${project.name} verified progress`}
                          showValue={false}
                        />
                        <span className="text-xs text-muted">{formatPercent(project.progressPercent)}</span>
                      </td>
                      <td className="p-3">
                        <StatusText
                          label={projectStatusLabels[project.status]}
                          colorClass={projectStatusColors[project.status]}
                        />
                      </td>
                      <td className="p-3">
                        <LinkButton href={`/dashboard/projects/${project.id}`} size="small">
                          Open Project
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
