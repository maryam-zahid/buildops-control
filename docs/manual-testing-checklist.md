# Manual Testing Checklist — Modules 1–3

Use a separate browser or an Incognito window for each role so that two accounts can stay signed in at the same time.

Test accounts to create first: 1 Administrator (already exists), 2 Project Managers (PM-A, PM-B), 1 Site Supervisor, 2 Workers, 2 Clients.

---

## Part A — Main workflow

| # | Who | Step | Expected result |
|---|---|---|---|
| 1 | Admin | Create the user accounts listed above (Administration → User Management). | Each account appears as Active. |
| 2 | Admin | Administration → Project Access → **Create Project**. Fill every field, choose PM-A and Client 1. | Project opens. Overview shows Project Manager = PM-A, Client = Client 1. |
| 3 | Admin | Open the project → **Project Members**. | PM-A is marked "Project Manager", Client 1 is marked "Project Client". |
| 4 | Admin | Add the supervisor and both workers from the project's Members page. Add one more from Administration → Project Access → Manage Members. | Both screens show the same member list straight away. |
| 5 | PM-A | Projects → open the project. Add requirements, phases, tasks and dependencies. | All are saved. Schedule shows the Gantt chart and the critical path. |
| 6 | PM-A | On each task set the Site Supervisor and assign workers. | Supervisor and workers appear on the task. |
| 7 | Worker | My Tasks → Submit Progress with 1–3 photos. | Report shows "Submitted" in My Submissions. Progress does not change yet. |
| 8 | Supervisor | Verification Queue → Review → Verify. | Task verified quantity and percent increase. |
| 9 | Client 1 | Dashboard and Projects → Progress. | Only this project; verified progress is shown with a % sign. |
| 10 | Admin | Project → Progress, Site Reports, Members, Tasks, Schedule; Audit Logs. | Admin can see everything, including worker photos, supervisor feedback and daily site reports. |

---

## Part B — Project creation (positive and negative)

- [ ] Admin sees **Create Project** on Project Access and on the Projects list.
- [ ] Create form contains: Project Name, Type, Location, Floors, Covered Area, Units, Project Manager, Client, Start Date, Planned End Date.
- [ ] Project Manager dropdown lists only **active** Project Manager accounts (deactivate PM-B and check that it disappears).
- [ ] Submitting without a Project Manager shows a field error.
- [ ] With no active Project Manager accounts, the form shows a warning and the Create button is disabled.
- [ ] PM-A: Projects page has **no** Create Project button; dashboard and global search have no create link.
- [ ] PM-A opens `/dashboard/projects/create` directly → Access Denied.
- [ ] Admin → Permission Management: "Create Projects" cannot be granted to any other role.
- [ ] Audit Logs show "Project Created" and "Project Manager Assigned".

## Part C — Project Manager access

- [ ] PM-A sees only projects where PM-A is the Project Manager.
- [ ] PM-B (not assigned) does not see the project in the list.
- [ ] PM-B opens the project URL directly (overview, tasks, schedule, progress, requirements, members) → Access Denied.
- [ ] PM-A can edit project details but the Client is shown read-only ("Only the administrator can change the client").
- [ ] Admin can change the Client on Edit Project. The old client loses access and the new client is added as a member.

## Part D — Project Manager reassignment

- [ ] Admin → project Members → Reassign Project Manager → PM-B.
- [ ] PM-B now sees and manages the project.
- [ ] PM-A no longer sees the project; direct URL → Access Denied.
- [ ] Tasks, requirements and audit entries made by PM-A are still there.
- [ ] Audit Logs show "Project Manager Assigned" with the reassignment description.
- [ ] Reassigning to the current manager shows "This user is already the Project Manager."

## Part E — Membership safeguards and synchronisation

- [ ] Adding the same user twice shows "already a project member".
- [ ] Project Manager accounts are not offered in "Add Member" (they are set only through Assign/Reassign).
- [ ] Remove button is disabled for the Project Manager and the Project Client.
- [ ] Removing a worker who has an active task assignment is refused.
- [ ] Removing a supervisor who still supervises a task is refused.
- [ ] A change on Project Access → Manage Members appears on the project's Members page after refresh, and the reverse.
- [ ] PM-A, the supervisor and the client see the Members page as a read-only team list with no add or remove controls.
- [ ] Every add, remove and reassignment appears in Audit Logs.
- [ ] Admin → User Management: changing the role of a user who is a project member is refused with a clear message.

## Part F — Administrator navigation and monitoring

Check on mobile (≤768px), tablet (769–1024px), desktop and wide desktop.

- [ ] Admin sidebar and mobile drawer show **no** My Tasks, My Submissions, Supervised Tasks, Verification Queue or Daily Site Reports, and no "Site Work" group.
- [ ] Global search for "tasks", "verification" or "submissions" returns no site-work pages for the admin.
- [ ] Opening those URLs directly as admin shows the notice that administrators cannot submit or verify progress.
- [ ] Project → **Site Reports** (admin and PM): worker reports with photos, status, verified quantity, supervisor feedback, delay reasons, and daily site reports.
- [ ] Admin cannot submit progress or verify a report from any screen.
- [ ] Workers and supervisors still see their Site Work menu items as before.

## Part G — Progress presentation

- [ ] Verified Progress shows a % sign (for example `0.8%`, not `0.8`).
- [ ] Planned by Today shows `0%`, not `0`.
- [ ] Ahead / Behind shows percentage points, for example `+0.8 pp` (green), `−2.5 pp` (red) or `0 pp`.
- [ ] Percentages use at most one decimal everywhere: project list, task list, Gantt tooltip, progress bars, dashboards.
- [ ] S-curve starts at **W0**. If the project has not started yet, the note under the chart says so and the verified point is drawn at W0.
- [ ] Weighted results are unchanged (example from testing: task 40%, project about 0.8%, phase 16%, Ground floor about 2%).

## Part H — Regression (existing features)

- [ ] User create, edit, activate and deactivate still work and are audited.
- [ ] Permission Management still saves configurable permissions.
- [ ] CPM: the D1 network (A–K) still gives 32 weeks and critical path A-B-C-E-F-H-I-J-K.
- [ ] Circular dependency is still rejected.
- [ ] Evidence request → worker adds photos → report returns to the queue.
- [ ] Reject / Correct / Request evidence without feedback is still refused.
- [ ] Daily site report for the same project and date updates the existing report.
- [ ] Photo links open only for users allowed to see that project.

## Automated checks

```powershell
npm test
npx prisma validate --config ./prisma7.config.ts
npx tsc --noEmit
npx eslint .
npm run build
```

- [ ] `npm test` passes (9 tests).
- [ ] Every other command finishes without errors.

---

## Part I — Frontend screens on demo data (feature/frontend-completion)

Every demo screen shows a blue **DEMO** banner. Nothing on these screens is saved; a page reload restores the sample data.

### Notifications (E4)
- [ ] Every role, including the administrator, sees **Notifications** under Workspace.
- [ ] The bell shows an unread count and the latest 3 notifications for that role, with a **View all notifications** link.
- [ ] Notifications page: Type and Status filters, result count, Reset Filters, Mark as read, Mark All as Read.
- [ ] Worker, supervisor, PM, procurement, architect and client each see notifications meant for their role only.

### Issue Reports (S5 supervisor, W4 worker)
- [ ] Supervisor and worker see **Issue Reports** under Site Work; the administrator does not.
- [ ] The Task list contains only the user's real tasks (supervised tasks or assigned tasks).
- [ ] Supervisor can choose Delay (asks for days) and Equipment breakdown (asks for equipment); the worker cannot choose Delay.
- [ ] Submitting with empty fields shows field errors; a valid issue appears at the top of the list with an "Open" status and a "Nothing was saved" message.
- [ ] Opening /dashboard/site/issues as administrator shows the role notice.
- [ ] Mobile (390 px): form fields stack, buttons are full width, issues show as cards.

### BOQ and Estimated Cost (K1, B1–B7, K2)
Open a project → **BOQ and Estimated Cost** (PM, supervisor, procurement and admin who are members).
- [ ] BOQ: Status Draft, 14 items, Missing Rates = 1 (WP-01). Approve & Lock is disabled with a message naming WP-01.
- [ ] PM: Edit WP-01, add a material line or labour rate, Save → Missing Rates becomes 0 and Approve & Lock is enabled.
- [ ] Item editor: changing quantity, consumption, wastage or rate updates Calculated Cost immediately. RCC-02 shows Item total PKR 4,533,536.
- [ ] Choosing a material fills its Rate Log rate. Wastage above 50%, zero consumption or a duplicate code shows an error.
- [ ] Lump-sum: shares that do not add up to the amount show the difference as an error.
- [ ] Approve & Lock opens a confirmation dialog; after confirming, editing buttons disappear and **Request Budget Change** appears.
- [ ] Supervisor, procurement and admin see the BOQ read-only (no Add, Edit or Lock).
- [ ] Estimated Cost: cost per sq ft uses the project's real covered area; phase table and material quantities add up to the total.
- [ ] Versions: v3 pending, v2 locked, v1 superseded; v1 → v2 changes table.
- [ ] Budget Changes: supervisor and PM can submit a request; only the PM sees Approve and Reject with the impact preview; rejecting without a note shows an error.
- [ ] A user who is not a member of the project gets Access Denied on every cost URL.
- [ ] `npm test` passes (16 tests, including 7 BOQ calculation tests).
