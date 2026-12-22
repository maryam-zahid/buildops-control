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

### BOQ and Estimated Cost (K1, B1–B7, K2) — shared demo state
Open a project → **BOQ and Estimated Cost** (PM, supervisor, procurement and admin who are members).
The four cost screens share one demo state per project until the page is reloaded.
- [ ] BOQ opens at **version 2, Locked**. Its total equals the Estimated Cost total, the v2 total on Versions and the BOQ total in the Budget Changes impact preview.
- [ ] Versions: v2 locked, v1 superseded; "What changed v1 → v2" lists BW-01 and FN-05, and their differences add up to the v1 → v2 change.
- [ ] Budget Changes: BCR-002 + BCR-003 amounts equal the v1 → v2 change. BCR-004 (+312,000 on RCC-02) is pending.
- [ ] PM approves BCR-004 → BOQ shows version 3, RCC-02 total shows "incl. +312,000 approved change", Estimated Cost total rises by 312,000, and Versions shows v3 locked with v2 superseded.
- [ ] Rejecting a request without a note shows an error; rejecting with a note keeps the baseline unchanged.
- [ ] Supervisor or PM submits a new request → it gets the next code (BCR-005) and appears for the PM.
- [ ] PM → **Show Draft Stage**: BOQ becomes version 1 draft with Missing Rates = 1 (WP-01); Approve & Lock is disabled; Budget Changes says the BOQ is not approved yet; Versions shows no approved version.
- [ ] Edit WP-01 (add bitumen or a labour rate), Save → Approve & Lock → version 1 locked appears on Versions.
- [ ] **Restore Locked Baseline** returns to version 2.
- [ ] Item editor: RCC-02 Item total PKR 4,533,536; changing quantity, consumption, wastage or rate recalculates immediately; materials offered are the shared catalogue (cement, sand, crush, steel 12/16 mm, bricks, bitumen).
- [ ] Supervisor, procurement and admin see the BOQ read-only.
- [ ] A user who is not a project member gets Access Denied on every cost URL.

### Procurement (R1–R3) — shared demo state per project
Sign in as the Procurement / Store Officer (member of at least one project).
- [ ] Sidebar shows **Procurement → Stock, Material Requests**. PM sees both read-only; worker, supervisor, architect and client do not see them.
- [ ] **Dashboard (R1):** 4 shortages (OPC Cement short 280, Steel 12 mm 1,450, Bricks 3,000, Crush 750), 2 approved requests without PO, 4 issued POs with PO-0014 and PO-0016 late in red, 1 invoice mismatch, rate alerts (Steel 12 mm +2.6%, Bricks +6.7% …).
- [ ] **Stock (R2):** OPC Cement available 140, Steel 12 mm 2,150, Bricks 9,000, Sand 610, Crush 450, Bitumen 135. Filters: search, category, "Below 7-day need", Reset.
- [ ] Issue 180 bags of cement → error "cannot be more than the available stock (140)". Issue without a task → error.
- [ ] Issue 40 bags to a task → success message; available becomes 100 on Stock, on the dashboard shortage (short 320) and in the New Request form.
- [ ] Wastage without a reason → error. Return adds stock back.
- [ ] Opening Stock: only Bitumen has no opening entry, so only Bitumen shows an input; others show "Recorded: …".
- [ ] Ledger: shows every movement newest first with + / − quantities; Back to Stock returns to the list.
- [ ] PM opening Stock sees no Opening Stock, Record Movement or Issue buttons.
- [ ] **Material Requests (R3):** 6 requests (2 pending, 2 approved, 1 ordered, 1 rejected) with status and search filters.
- [ ] New Request: empty date, past date, empty material, zero quantity and the same material twice each show an error; each line shows available stock and the 7-day need.
- [ ] Submitting a valid request opens its detail as MR-0035 "Pending approval" with a demo message; it also appears in the list and the stats.
- [ ] Approved request detail: steps show Approved; "Create Purchase Order" is disabled with a note that R4 comes next.
- [ ] Rejected MR-0029 shows the PM's reason and **Copy to New Request** pre-fills the form.
- [ ] Switching the project picker shows that project's own demo data; changes in one project do not appear in another.
- [ ] Mobile (390 px): stock and requests show as cards, dialogs fit the screen, buttons are full width.
- [ ] `npm test` passes (31 tests: BOQ, stock ledger, material request rules and demo data consistency).
