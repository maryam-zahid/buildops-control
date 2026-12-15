"use client";

import { useMemo, useState } from "react";
import UserStatusButton from "@/components/users/user-status-button";
import Button, {
  LinkButton,
} from "@/components/ui/button";
import Card from "@/components/ui/card";

import {
  roleLabels,
  roleOptions,
} from "@/constants/roles";

import type {
  UserListItem,
  UserRoleFilter,
  UserStatusFilter,
} from "@/types/user.types";

type UsersDirectoryProps = {
  users: UserListItem[];
  currentUserId: string;
};
function AccountStatus({
  isActive,
}: {
  isActive: boolean;
}) {
  return (
    <span
      className={
        isActive
          ? "font-medium text-success"
          : "font-medium text-danger"
      }
    >
      {isActive ? "Active" : "Inactive"}
    </span>
  );
}

export default function UsersDirectory({
  users,
  currentUserId,
}: UsersDirectoryProps) { 
  const [search, setSearch] = useState("");

  const [roleFilter, setRoleFilter] =
    useState<UserRoleFilter>("ALL");

  const [statusFilter, setStatusFilter] =
    useState<UserStatusFilter>("ALL");

  const filteredUsers = useMemo(() => {
    const query = search.trim().toLowerCase();

    const phoneQuery = query.replace(
      /[\s()+-]/g,
      ""
    );

    return users.filter((user) => {
      const fullName =
        `${user.firstName} ${user.lastName}`.toLowerCase();

      const email = user.email.toLowerCase();

      const phoneNumber = (
        user.phoneNumber ?? ""
      ).replace(/[\s()+-]/g, "");

      const matchesPhone =
        phoneQuery.length > 0 &&
        /^\d+$/.test(phoneQuery) &&
        phoneNumber.includes(phoneQuery);

      const matchesSearch =
        query === "" ||
        fullName.includes(query) ||
        email.includes(query) ||
        matchesPhone;

      const matchesRole =
        roleFilter === "ALL" ||
        user.role === roleFilter;

      const matchesStatus =
        statusFilter === "ALL" ||
        (statusFilter === "ACTIVE" &&
          user.isActive) ||
        (statusFilter === "INACTIVE" &&
          !user.isActive);

      return (
        matchesSearch &&
        matchesRole &&
        matchesStatus
      );
    });
  }, [
    users,
    search,
    roleFilter,
    statusFilter,
  ]);

  function resetFilters() {
    setSearch("");
    setRoleFilter("ALL");
    setStatusFilter("ALL");
  }

  const hasFilters =
    search !== "" ||
    roleFilter !== "ALL" ||
    statusFilter !== "ALL";

  return (
    <div className="min-w-0 space-y-5">

      {/* Search and filter controls */}

      <Card className="space-y-5">
        <div className="space-y-1">
          <h2 className="app-section-title">
            Search and Filter
          </h2>

          <p className="app-description">
            Find users by their account details,
            assigned role or account status.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:grid-cols-4">

          {/* Search */}

          <div className="min-w-0 space-y-2 tablet:col-span-2">
            <label
              htmlFor="user-search"
              className="app-label"
            >
              Search Users
            </label>

            <input
              id="user-search"
              type="search"
              value={search}
              onChange={(event) =>
                setSearch(event.target.value)
              }
              placeholder="Search name, email or phone"
              className="app-input"
            />
          </div>

          {/* Role filter */}

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="role-filter"
              className="app-label"
            >
              Role
            </label>

            <select
              id="role-filter"
              value={roleFilter}
              onChange={(event) =>
                setRoleFilter(
                  event.target.value as UserRoleFilter
                )
              }
              className="app-input"
            >
              <option value="ALL">
                All Roles
              </option>

              {roleOptions.map((role) => (
                <option
                  key={role.value}
                  value={role.value}
                >
                  {role.label}
                </option>
              ))}
            </select>
          </div>

          {/* Account status filter */}

          <div className="min-w-0 space-y-2">
            <label
              htmlFor="status-filter"
              className="app-label"
            >
              Account Status
            </label>

            <select
              id="status-filter"
              value={statusFilter}
              onChange={(event) =>
                setStatusFilter(
                  event.target.value as UserStatusFilter
                )
              }
              className="app-input"
            >
              <option value="ALL">
                All Statuses
              </option>

              <option value="ACTIVE">
                Active
              </option>

              <option value="INACTIVE">
                Inactive
              </option>
            </select>
          </div>
        </div>

        {/* Results count and reset */}

        <div className="flex flex-col gap-3 border-t border-border pt-4 tablet:flex-row tablet:items-center tablet:justify-between">
          <p
            aria-live="polite"
            className="app-description"
          >
            Showing {filteredUsers.length} of{" "}
            {users.length} users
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

      {/* Empty state */}

      {filteredUsers.length === 0 ? (
        <Card className="space-y-4 text-center">
          <h2 className="app-section-title">
            {users.length === 0
              ? "No users registered"
              : "No matching users found"}
          </h2>

          <p className="app-description">
            {users.length === 0
              ? "Create a user to get started."
              : "Try changing your search or selected filters."}
          </p>

          {hasFilters && (
            <Button
              variant="secondary"
              onClick={resetFilters}
            >
              Clear Filters
            </Button>
          )}
        </Card>
      ) : (
        <>
          {/* Mobile and tablet user cards */}

          <div className="grid grid-cols-1 gap-4 tablet:grid-cols-2 desktop:hidden">
            {filteredUsers.map((user) => (
              <Card
                key={user.id}
                className="space-y-4"
              >
                <div className="flex min-w-0 flex-wrap items-start justify-between gap-3">
                  <h3 className="min-w-0 break-words text-lg font-semibold">
                    {user.firstName} {user.lastName}
                  </h3>

                  <AccountStatus
                    isActive={user.isActive}
                  />
                </div>

                <dl className="space-y-3">
                  <div>
                    <dt className="app-description">
                      Email Address
                    </dt>

                    <dd className="break-all text-sm">
                      {user.email}
                    </dd>
                  </div>

                  <div>
                    <dt className="app-description">
                      Phone Number
                    </dt>

                    <dd className="break-all text-sm">
                      {user.phoneNumber ??
                        "Not provided"}
                    </dd>
                  </div>

                  <div>
                    <dt className="app-description">
                      Assigned Role
                    </dt>

                    <dd className="text-sm">
                      {roleLabels[user.role]}
                    </dd>
                  </div>
                </dl>
         <div className="space-y-3 border-t border-border pt-4">
  <LinkButton
    href={`/dashboard/admin/users/${user.id}/edit`}
    variant="primary"
    size="small"
    fullWidth
  >
    Edit User
  </LinkButton>

  <UserStatusButton
    user={user}
    isCurrentUser={user.id === currentUserId}
    fullWidth
  />
</div>
              </Card>
            ))}
          </div>

          {/* Desktop and wide-screen table */}

          <Card className="hidden desktop:block">
            <div className="overflow-x-auto">
              <table className="app-table w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-border">
                    <th scope="col" className="p-3">
                      Name
                    </th>

                    <th scope="col" className="p-3">
                      Email Address
                    </th>

                    <th scope="col" className="p-3">
                      Phone Number
                    </th>

                    <th scope="col" className="p-3">
                      Role
                    </th>

                    <th scope="col" className="p-3">
                      Status
                    </th>
                    <th scope="col" className="p-3">
  Actions
</th>
                    
                  </tr>
                </thead>

                <tbody>
                  {filteredUsers.map((user) => (
                    <tr
                      key={user.id}
                      className="border-b border-border last:border-b-0 hover:bg-background/50"
                    >
                      <td className="p-3 font-medium">
                        {user.firstName}{" "}
                        {user.lastName}
                      </td>

                      <td className="break-all p-3">
                        {user.email}
                      </td>

                      <td className="p-3">
                        {user.phoneNumber ??
                          "Not provided"}
                      </td>

                      <td className="p-3">
                        {roleLabels[user.role]}
                      </td>

                      <td className="p-3">
                        <AccountStatus
                          isActive={user.isActive}
                        />
                      </td>
                    <td className="p-3">
  <div className="flex flex-wrap items-start gap-2">
    <LinkButton
      href={`/dashboard/admin/users/${user.id}/edit`}
      variant="primary"
      size="small"
    >
      Edit User
    </LinkButton>

    <UserStatusButton
      user={user}
      isCurrentUser={user.id === currentUserId}
    />
  </div>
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