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

### Issue Reports (S5 supervisor, W4 worker) — LIVE since Part K
See Part K4.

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
- [ ] Approved request detail: steps show Approved; **Create Purchase Order** (Procurement only) opens the new PO form for that request.
- [ ] Rejected MR-0029 shows the PM's reason and **Copy to New Request** pre-fills the form.
- [ ] Switching the project picker shows that project's own demo data; changes in one project do not appear in another.
- [ ] Mobile (390 px): stock and requests show as cards, dialogs fit the screen, buttons are full width.
- [ ] Covered by the full automated run in Part J.

## Part J — Remaining frontend (consolidated cycle)

Figures below are the demo values on **22 Dec 2026**. On later dates more purchase orders, invoices and RFIs show as late or overdue; that is expected. Every screen in this part shows a **DEMO** notice, and a page reload restores the sample data. Each project keeps its own demo data.

### J1 Permissions and navigation
- [ ] Procurement / Store Officer sidebar: Procurement → Stock, Material Requests, Purchase Orders, Goods Receipts, Suppliers, Rate Log, Equipment; Finance → Supplier Invoices, Payments.
- [ ] Project Manager sidebar: Workspace → Approvals; Procurement and Finance groups visible but read-only (no create, record, issue or void buttons).
- [ ] Site Supervisor, Worker, Architect and Client do not see the Procurement or Finance groups; opening `/dashboard/procurement/purchase-orders` directly shows Access Denied.
- [ ] Permission Management lists the new keys: View Drawings and Approvals, View Inspections, Defects and RFIs, View Task Readiness, View Delay Reports, View Approvals Inbox.
- [ ] A user who is not a member of a project gets Access Denied on every new `/dashboard/projects/[id]/…` page.
- [ ] Project page → Project Workspace shows only the cards the role may open (Drawings, Inspections/RFIs, Readiness, Delays, Costs and Reports, Invoices for the Client).

### J2 Purchase Orders (R4)
- [ ] List: 11 POs; stats Draft 0, Issued 3, Partially Received 1, Late 2 (PO-0014, PO-0016 in red); filters by status, supplier and search.
- [ ] MR-0031 → Create Purchase Order: supplier Al-Noor suggested, cement 400 @ 1,420 and sand 900 @ 95 prefilled; total updates when quantity or rate changes.
- [ ] Validation: no supplier, expected date before today, zero quantity, an empty line and the same material twice each show an error.
- [ ] Create → PO-0019 Draft with a demo message; MR-0031 now shows **Ordered** and links to PO-0019; Procurement Dashboard shows 1 approved MR without PO.
- [ ] Issue to Supplier (confirmation) → Issued; Cancel PO needs a reason of 5+ characters; cancelling PO-0019 puts MR-0031 back to Approved.
- [ ] Print Preview shows the order with "DEMO – NOT A VALID ORDER"; Print opens the browser print dialog.

### J3 Goods Receipts (R5)
- [ ] PO-0016 → Record Goods Receipt: steel 12 mm outstanding 2,000, steel 16 mm 1,000.
- [ ] Accepted 1,900 + rejected 200 on steel 12 mm → error (more than outstanding). Rejected 50 without a reason → error. All zero → error. Future date → error.
- [ ] Accepted 2,000 (12 mm) and 1,000 (16 mm) → GRN-0014 listed; PO-0016 becomes **Received**; Stock shows steel 12 mm 4,150 and the ledger has a "GRN-0014 · PO-0016" receipt.
- [ ] A partial receipt (e.g. 500) leaves the PO **Partially received** with the rest outstanding.

### J4 Suppliers, Rate Log, Equipment (R6–R8)
- [ ] Suppliers: 6 (5 active); category filter and Active only; Add Supplier rejects a duplicate name, a bad phone number and no materials; Edit keeps changes until reload.
- [ ] Supplier detail shows purchase history, rate history and invoiced / paid / balance.
- [ ] Rate Log: Steel 12 mm latest PKR 275, previous 268, change +2.6%; trend chart has 3 points.
- [ ] Add Rate 1,600 for cement (+12.7%) → warning; saving without a 10+ character note is refused; with a note the entry appears and the Procurement Dashboard rate alert shows +12.7% in red. New PO lines suggest the new rate; the BOQ total does not change.
- [ ] Equipment: 7 items (2 available, 4 in use, 1 under repair; rent per day PKR 8,500). Allocate needs a task and an end date on or after the start; Release, Report Breakdown (reason required) and Mark Repaired change the status and the History dialog.
- [ ] Mark CM-02 repaired, or report CM-01 broken, and check that Task Readiness changes for T-22 / T-24.

### J5 Drawings (AR1, AR3, AR4, CL2, AR2)
- [ ] Drawings list: 8 drawings; Approved 5, Under Review 2 (S-04 v2 with PM and Client, P-01 v1 with the Client), Changes Requested 1 (A-05).
- [ ] Architect: Add Drawing validates the code (A-06 style, unique), title and file; v1 goes to Under review. Upload New Version is disabled while a version is under review; on A-05 it is enabled.
- [ ] PM opens S-04: Approve v2 → still waiting for the Client; Client approves → v2 becomes current and v1 shows Superseded. Request Changes needs a 10+ character note.
- [ ] Client (mobile 390 px) sees Drawing Approval with only Approve / Request Changes; history and versions tabs work.
- [ ] Architect dashboard (AR1): changes requested 1, under review 2, assigned RFIs 2 (1 blocking) with age.
- [ ] Architect opens Client Requirements: read-only text, no add/edit buttons, Open Drawings button.

### J6 Quality and RFIs (Q1–Q4)
- [ ] Inspections: 4 (2 pass, 2 fail); Inspections Due lists T-22, T-23 and T-31 (re-inspection).
- [ ] Supervisor → Record Inspection: every item must be OK / Not OK; Not OK needs a description; result preview shows PASS or FAIL.
- [ ] FAIL on a task raises one defect per Not OK item; a PASS re-inspection of T-31 resolves DEF-0007 and DEF-0008 and T-31 leaves the quality block on Readiness.
- [ ] Defects: 2 open with age; Re-inspect opens the checklist for that task.
- [ ] RFIs: open 2 (RFI-013 blocking), answered 1, closed 1; Blocking only filter.
- [ ] Supervisor raises an RFI (subject 5+, question 15+ characters, assignee required) → RFI-015 Raised.
- [ ] Architect answers RFI-013 → Answered; Supervisor can Close or send a Follow-up (back to Raised). PM closes RFI-011 (PM raised it). Admin sees no action buttons.

### J7 Readiness and Delays (E1–E3)
- [ ] Readiness Board: Ready 2 (T-25, T-26), At risk 3 (T-22, T-24, T-32), Blocked 3 (T-23, T-31, T-41); filters by phase, supervisor and critical only; Six Checks dialog lists all checks.
- [ ] Changes elsewhere move cards: answering RFI-013 clears the RFI check of T-23; recording crush on PO-0018 changes its material check.
- [ ] Delay Reports: Reported 2, Confirmed 1 (2 days). DR-0003 chain shows PO-0014 and CM-02 as suggested causes and T-23 (its successor) as the affected task, with the "not a legal finding" note.
- [ ] Confirm Delay is disabled until a cause is confirmed; Confirm / Remove / Undo / Add Link work; confirming DR-0003 shows it on the Client's progress page and dashboard.

### J8 CostTrace finance (K3–K7, P9, CL3)
- [ ] Supplier Invoices: waiting for approval 2, mismatches 1 (INV-5521, quantity), approved balance PKR 3,226,000.
- [ ] INV-5521 match view shows invoice qty 1,200 in red against 1,000 received. Record Invoice: a duplicate supplier number, future date and due date before the invoice date are refused. Void INV-5521, then billing 1,000 @ 275 against PO-0016 shows Matched (billing 1,200 again shows Quantity mismatch).
- [ ] Void needs a reason; paid invoices cannot be voided.
- [ ] Approvals (PM): Material Requests 2, Supplier Invoices 2 (INV-5521 listed as held), Budget Changes 1 (BCR-004), Drawings 1 (S-04 v2). Reject needs a 10+ character reason.
- [ ] Approve BCR-004 → BOQ v3, Estimated Cost +312,000 and the Cost Reports budget all change. Approve INV-5502 → it appears in Payments. Approve MR-0034 → it can be ordered.
- [ ] Payments: the yellow "record only" note is visible; amount above the balance, a future date and a cheque without a number are refused; recording 420,000 on SI-0003 marks it Paid.
- [ ] Labour and Other Costs (PM): "awaiting team approval" note; labour spent PKR 4,182,000; entering an amount over an item's labour budget shows a warning.
- [ ] Client Invoices (PM): billed 24,000,000, received 15,000,000, overdue 3,000,000 (CI-0003). New Invoice cannot exceed the unbilled 24,000,000; Record Client Payment updates the status.
- [ ] Client: Project → Invoices and Payments is read-only (no buttons); a Site Supervisor opening that URL gets Access Denied.
- [ ] Cost Reports (PM, Admin): budget PKR 42.0 M, committed 12.8 M, actual 6.4 M; five tabs; phase and date filters change the tables; Export PDF / Excel show the demo message.

### J9 Upgraded existing screens
- [ ] PM dashboard: live statistics unchanged; live S-curve for the first project; demo cost figures, pending approvals (6) and readiness panel with DEMO notice.
- [ ] Supervisor dashboard: demo due inspections, open RFIs and alerts (blocked tasks, CM-02 under repair, late POs).
- [ ] Client dashboard: verified progress (live) plus demo confirmed delays, drawings awaiting approval and invoices.
- [ ] Tasks list, Supervised Tasks and My Tasks show a Readiness column / badge with a DEMO tag; completed tasks show "Done".
- [ ] Task Details: tabs Overview, Dependencies, Team, Progress (live and unchanged) and Materials, Equipment, Drawing, Quality, Readiness (demo).
- [ ] Daily Site Reports: "Received Today" panel (read-only, demo) and Report Issue link above the unchanged live form.
- [ ] Progress: Progress by Zone and Phase Drill-down (live, for roles that can view tasks); Confirmed Delays card (demo).
- [ ] Schedule: Week / Month buttons change the Gantt scale; bars, critical colour and today line stay correct.
- [ ] Mobile 390 px and tablet 900 px: every new list shows cards, dialogs fit, tabs scroll horizontally.

### J10 Automated checks
```bash
npm test
npx tsc --noEmit
npx eslint .
npm run build
```
- [ ] `npm test` passes **71 tests** (BOQ, CPM, forecast, progress, project status rules, hold point, stock, purchasing, project rules and demo data consistency).
- [ ] TypeScript, ESLint and the production build finish without errors.

---

## Part K — Module 2/3 completion (feature/module-2-3-completion)

Run `npx prisma migrate deploy --config ./prisma7.config.ts` first (adds migrations `20261230090000_complete_planning_site_reporting` and `20261230120000_add_hold_point_inspections`).

### K1 Plan approval and baseline (PM)
- [ ] New project (Planning): Schedule page shows "Plan Approval", the four date cards and "Not approved" for the baseline finish.
- [ ] A task without a supervisor: the panel lists "Assign a site supervisor to: …" and the button is disabled.
- [ ] Assign supervisors to all tasks → "Approve plan and set baseline" → success message; project status is Active; grey baseline bars appear under the Gantt bars; audit log has PLAN_APPROVED.
- [ ] Change a task duration: the coloured bar moves, the grey baseline bar does not; Progress page says "The planned line is the approved baseline".
- [ ] "Set baseline v2" without a reason → field error; with a reason → v2; audit log PLAN_REBASELINED with the reason.
- [ ] Supervisor, worker and client see the panel text but no button.

### K2 Project status rules
- [ ] Edit Project: Planning → Active without approval → error under Project Status.
- [ ] Active → Completed with unfinished tasks → error with the count. Active → Planning after approval → error.
- [ ] Project On Hold: worker submit → error "only while the project is active"; supervisor can still verify a submitted report; daily report project list hides the project.
- [ ] Completed project: adding a phase, task, dependency or worker → error "plan can no longer be changed".

### K3 Progress, actual dates and forecast
- [ ] Worker work date older than 2 days → field error; the date picker allows today and the 2 days before.
- [ ] Supervisor "Correct" → report shows **Corrected** (green) for the worker and on Site Reports; it counts in the Verified card and in progress.
- [ ] First verification sets the task's actual start; verifying to 100% sets actual finish (check in the database or audit metadata).
- [ ] Schedule: if work is behind, Forecast Finish moves past the plan and "Against Expected" shows the days late with a red alert when past the expected completion.

### K4 Site issues (LIVE)
- [ ] Worker: Issue Reports lists only assigned tasks; Delay asks for days; Equipment breakdown asks for the equipment name; description under 10 characters → error.
- [ ] Valid issue → "ISS-0001 reported" message; the issue stays after a page refresh (saved).
- [ ] Supervisor sees the worker's issue on a supervised task with a **Resolve** button; resolving needs a note of 5+ characters; the card then shows who resolved it and when.
- [ ] PM: project Site Reports shows the "Open Site Issues" card and the issue list with Resolve; Admin sees the list without Resolve.
- [ ] A worker of another task cannot report on this task (not listed; a forged request returns "Select one of your own tasks").
- [ ] Project in Planning: reporting an issue → error.

### K5 Daily site report fields
- [ ] Work Performed, Weather and Supervisor Remarks save, show in Recent Reports and on the PM's Site Reports page.

### K6 Hold-point inspection (G5)
Set up: task A "Footing steel" with **Hold-point inspection: Required**, task B "Site clearing" without it, task C "Foundation pour" depending on A. Same supervisor on all three.
- [ ] B: verify to 100% → status **Completed** (unchanged behaviour), no inspection panel on its Task Details.
- [ ] Worker tries to submit on C while A is not passed → page shows "blocked until the hold-point inspection passes for: Footing steel"; a forged submit is refused.
- [ ] A: verify to 100% (one report corrected) → status **Awaiting Inspection**; worker's My Tasks hides Submit Progress; Supervised Tasks shows the "Awaiting Inspection" card and a **Record Inspection** button.
- [ ] Another supervisor, the PM, the admin and the worker see the panel and history but no form.
- [ ] Task supervisor: FAIL without a reason → field error. FAIL with a reason → "back In Progress"; verified quantity and 100% bar unchanged; history shows INS-0001 FAIL with reason, inspector and time.
- [ ] After FAIL: worker cannot add quantity; C still blocked; PM: removing the A → C dependency, unticking the hold point or changing A's planned quantity → error; marking the project Completed → error.
- [ ] Re-inspection PASS (attempt 2) → A **Completed**, Actual Finish = today; C can now receive progress; a third inspection on A → "already passed".
- [ ] Audit log shows INSPECTION_FAILED and INSPECTION_PASSED with attempt and reason.
- [ ] Mobile 390 px: PASS / FAIL options stack, buttons full width, history readable.

### K7 Automated checks
- [ ] `npm test` passes 71 tests.
- [ ] `npm run test:integration` against a database whose name ends with `_test` (migrations applied) passes 12 scenarios; against any other database it refuses to run.
- [ ] `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate --config ./prisma7.config.ts` and `npm run build` finish without errors.

---

## Part L — Readiness and Delay Traceability (feature/readiness-delay-traceability)

Run `npx prisma migrate deploy --config ./prisma7.config.ts` first (adds `20261230150000_add_delay_reports`,
`20261230160000_add_delay_review`, `20261230170000_add_delay_impact`, `20261230180000_add_delay_photos`).

Set up (same as the integration test): one Active project with phase "Foundation" and tasks
**Footing steel** (2 days, hold point) → **Foundation pour** (1 day) → **Plinth walls** (4 days), plus a standalone
**Water tank** (3 days, drawing reference P-01). One supervisor on all four; worker W on steel, pour and walls only;
a second worker W2 on no task. Plan approved.

**Readiness labels in the hybrid phase.** The status is calculated as before (BLOCKED, AT RISK, READY), but every
screen shows how many applicable checks are **Not evaluated** because their module is not live (materials,
blocking RFIs, and a drawing the task references). A READY result with unevaluated checks is shown as
**"Live checks passed · N not evaluated"** (information colour, not green). Plain **"Ready"** appears only when
every applicable check has passed and there is no warning. **Not applicable** (no predecessor tasks, no drawing
reference on the task) is not missing and is not counted. Full readiness verification as defined in SRS 6.8 is
**pending live integration** of Modules 4, 6 and 7.

**SRS 6.8 rules used on every screen.** The look-ahead window (default filter on the board, the summary cards and
the dashboard counts) is **tasks not started and planned to start within the next 14 days** (a task with no schedule
is included). Assignment (condition 3) passes when the task has **a site supervisor or at least one worker**
(SRS option a). A critical task whose unfinished predecessor is behind its planned progress gets the warning
"... is behind its planned progress" (SRS "potential schedule issue").

**SRS 6.9 permissions.** A worker reports delays on tasks assigned to them; a site supervisor reports on any
unfinished task of a project they belong to and can suggest further records (the PM confirms them); the Project
Manager can report delays, reviews, links and resolves. Estimated days can be 0 to 90 (the 90 limit is an
assumption to catch typing mistakes).

"Automated" names the integration scenario in `tests/integration/readiness-delay-flow.test.mts` that checks the
same rule through the services and PostgreSQL. **Manual status** is the browser result; every row is still
**Pending** because the browser tests have not been run yet.

| TC | Scenario | Steps | Expected result | Automated | Manual status |
|---|---|---|---|---|---|
| TC-114 | Blocker names the responsible record | PM → Task Readiness | Foundation pour shows **"Blocked · 2 not evaluated"**: "Footing steel (0% verified)"; the evidence chip opens Footing steel. Footing steel is **"At risk · 2 not evaluated"** with "planned start was … days ago" | TC-114 | Pending |
| TC-115 | Supervisor alone satisfies assignment; demo-module checks | Expand Water tank (supervisor, no workers) | Assignment **Pass** with "Assigned: Supervisor …, 0 workers."; Materials, Drawing (P-01) and RFI show **Not evaluated** with the blue notice "3 applicable checks are not evaluated"; the badge carries "· 3 not evaluated" | TC-115 | Pending |
| TC-116 | Open site issue is a warning | W reports a Material shortage issue on Plinth walls; PM reloads the board | Plinth walls shows the issue code under Warnings; the chip opens the issue on Site Reports | TC-116 | Pending |
| TC-117 | Readiness follows verification and inspection | Verify steel to 100% → FAIL inspection → PASS | Pour: blocked "waiting for hold-point inspection" → blocked "inspection failed" (steel shows Inspection Blocked) → predecessors Pass; steel leaves the board when completed | TC-117 | Pending |
| TC-118 | Access to readiness | W opens `/projects/[id]/readiness`; W and W2 open My Tasks | W gets Access Denied for the board; W's My Tasks shows live badges for pour and walls; W2 sees none | TC-118 | Pending |
| TC-119 | Badges in lists | PM opens Tasks; supervisor opens Supervised Tasks | Badge per unfinished task with the unevaluated count (no DEMO tag), first reason on hover; completed tasks show "Done" | TC-119 | Pending |
| TC-120 | Worker reports a delay with suggested causes | W → Issue and Delay Reports → Report a Delay → task Plinth walls | Suggestions list Foundation pour (incomplete predecessor) and the open issue (material shortage), both ticked; save shows "DL-0001 reported with 2 linked records" | TC-120 | Pending |
| TC-121 | Invalid input refused | Submit with −1 days (edit the HTML), then with an issue from another task | "Enter the delay in whole days (0–90)."; "Select an open issue on the same task"; forged cause keys → "no longer valid". 0 days is accepted (SRS "estimated days ≥ 0") | TC-121 | Pending |
| TC-122 | Who can report | W2 opens Issue and Delay Reports; PM opens Delay Reports; supervisor reports on Water tank | W2 has no tasks in the list; PM sees "Report a delay on this project" listing the project's unfinished tasks; supervisor saves DL-0002 | TC-122 | Pending |
| TC-123 | Site delay lists | W and supervisor open Issue and Delay Reports | W sees only DL-0001; supervisor sees DL-0001 and DL-0002 | TC-123 | Pending |
| TC-124 | Only the PM reviews | Supervisor opens DL-0001 | No Confirm / Remove / Decision / Corrective action forms; "Suggest another project record" is offered (saved as a suggestion); "Waiting for the Project Manager's review"; W cannot open the page | TC-124 | Pending |
| TC-125 | Confirm, remove with note, add a link | PM: confirm the issue link; remove the pour link without and then with a note; link Footing steel as Failed inspection; try the same record again | Confirm Delay is disabled until one cause is confirmed; removal needs a note and stays visible as Removed; duplicate link refused; the delayed task itself is not offered | TC-125 | Pending |
| TC-126 | Evidence changes | Supervisor resolves the linked site issue; PM reloads DL-0001 | Issue link shows "Changed since linked — Status: OPEN → RESOLVED"; unchanged links say "No change since linked" | TC-126 | Pending |
| TC-127 | Confirm, corrective action, resolve | PM confirms DL-0001, saves action (owner, due date), tries to remove the last confirmed cause, resolves | Decision line shows who and when; last confirmed cause cannot be removed; resolve needs a note; after Resolved, forms disappear; audit log has every step | TC-127 | Pending |
| TC-128 | Dismiss and register | PM dismisses DL-0002 without a note, then with one | Note required; register counts Waiting / Confirmed / Resolved / Dismissed correctly | TC-128 | Pending |
| TC-129 | Impact after float | Supervisor reports a 3-day Weather delay on Water tank; W reports a 2-day delay on Foundation pour; PM opens each | Tank: float 4, absorbed 3, "No change" to the project. Pour (critical): +2 days, Plinth walls "starts 2 days later"; the chain shows it on the right | TC-129 | Pending |
| TC-130 | Confirmation records the impact; client summary | PM links the pour team and confirms; client opens Progress | Impact panel shows "Recorded when confirmed: float 0, project +2 days, 1 successor moved"; client sees DL-0001 and the pour delay with cause and project days, without links or owners | TC-130 | Pending |
| TC-131 | Impact follows plan changes | PM removes the pour → walls dependency; reopens the pour delay | Current impact drops (no following tasks); recorded figures stay as confirmed | TC-131 | Pending |
| TC-135 | Partial readiness is never shown as plain Ready | After TC-131, move the project start date to today (Edit Project) and open the board, Task Details of Foundation pour, Tasks, My Tasks (W) and Supervised Tasks | Pour shows **"Live checks passed · 2 not evaluated"** everywhere (blue, not green); its Drawing check says **Not applicable** (no reference) and is not counted; Plinth walls (no predecessors) shows Predecessors **Not applicable**; summary cards show "Live Checks Passed 2", "Fully ready: 0", and the total of unevaluated checks; no task shows plain "Ready" | TC-135 | Pending |
| TC-136 | Unavailable data is not a delay cause | W opens Report a Delay and selects Foundation pour | No suggested causes (nothing blocked or at risk); materials and RFI are not offered as causes because they were not evaluated | TC-136 | Pending |
| TC-137 | Completed task without actual dates (before G3) | Mark an old completed predecessor (no actual start/finish) and open its successor's readiness | Predecessors **Pass**; no forecast warning; label "Live checks passed · 2 not evaluated" | TC-137 | Pending |
| TC-138 | Critical task, predecessor behind plan | Boundary wall (10 days, started today, 0% verified) → Main gate; open Main gate | Blocked (predecessor not complete) and the warning "This task is critical and Boundary wall is behind its planned progress (0% verified, 10% planned by today)" with a chip to Boundary wall | TC-138 | Pending |
| TC-139 | SRS 6.9 reporting and linking permissions | Supervisor reports a 0-day Weather delay on a task they do not supervise; PM reports on Water tank; supervisor links the tank team on the PM's delay; W tries to open the delay | Both reports save; the supervisor's link shows **Suggested** for the PM (no review buttons for the supervisor); the PM confirms it; W is refused | TC-139 | Pending |
| TC-140 | Readiness → delay suggestion | Set Main gate's planned start to yesterday; PM opens Delay Reports | "Suggested Delay Reports" lists Main gate with its readiness reason; **Report delay** opens the form with Main gate chosen, Boundary wall ticked and main cause "Incomplete predecessor task"; after saving, Main gate is no longer suggested; the supervisor does not see the card | TC-140 | Pending |
| TC-141 | Delay summary by cause | PM opens Delay Reports after TC-130 | "Delay Summary" lists each cause type with delays, confirmed and project impact, dismissed reports left out, and the total days added to the finish as recorded at confirmation | TC-141 + unit `summarizeDelays` | Pending |
| TC-142 | Delay photos | W reports a delay with one JPG; then tries a .txt file; PM opens the delay | The JPG shows on the delay detail and opens from the guarded link; the text file is refused ("JPG, PNG or WEBP") and nothing is saved; a report without photos still saves | TC-142 | Pending |
| TC-143 | Dashboards | PM, supervisor and client open their dashboards | PM and supervisor see "Task Readiness and Delays" per project (blocked, at risk, live checks passed, fully ready, checks not evaluated, first blocked tasks, delays waiting and confirmed) with links to Readiness and Delays; client sees "Confirmed Delays" only, without links or owners; the demo panels no longer show readiness or delay cards | — (manual only) | Pending |
| TC-132 | Readiness board usability | Board: status filter, "All unfinished tasks", Reset, expand checks; open each evidence chip type | Counts and result text match the filter; chips open the task, the issue (scrolled into view) or the inspection panel | — (manual only) | Pending |
| TC-133 | Delay screens layout and roles | 390 px and 900 px widths: Report a Delay form, register, Delay Chain; admin opens a delay | Forms stack and stay usable; chain scrolls horizontally; legal note visible; admin can read but has no review forms | — (manual only) | Pending |
| TC-134 | Regression | Re-run Part K (K1–K7) and the demo readiness section on E1 | Plan approval, status rules, forecast, site issues, daily report and hold-point flows behave as before; the demo board still updates from demo screens | Part K automated checks + `hold-point-flow` scenarios | Pending |

### L-Automated checks
- [ ] `npm test` passes 106 tests.
- [ ] `npm run test:integration` (database name ending in `_test`, migrations applied) passes 39 scenarios.
- [ ] `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate --config ./prisma7.config.ts` and `npm run build` finish without errors.

---

## Part M — Master data and equipment (feature/masters-equipment)

Run `npx prisma migrate deploy --config ./prisma7.config.ts` first (adds `20270101090000_add_materials`,
`20270101091000_add_suppliers`, `20270101092000_add_equipment`, `20270101093000_add_equipment_allocations`,
`20270101094000_link_equipment_site_issues`).

Accounts: Procurement Officer (PO), PM-A (member of project A only), PM-B (member of project B only), the Site
Supervisor and a Worker on project A. Project A is **Active** with tasks Foundation pour and Plinth walls (supervisor
set on Plinth walls); project B is in **Planning** with the task Basement excavation.

Materials, suppliers and equipment are **one list for the whole company**. Only the PO adds or changes them; the PM
and the Administrator can view. Nothing is deleted: records are deactivated (materials, suppliers) or retired
(equipment).

"Automated" names the scenario in `tests/integration/master-data.test.mts`. Every **Manual status** is
**Pending** because the browser tests have not been run yet.

| TC | Scenario | Steps | Expected result | Automated | Manual status |
|---|---|---|---|---|---|
| TC-144 | Add materials | PO → Procurement → Materials → Add OPC Cement (bag, Cement), Sand (cft), then OPC Cement (bag) again, then OPC Cement (kg); try name "X" | Codes MAT-0001, MAT-0002, MAT-0003; duplicate name + unit refused "already exists"; short name refused; audit log shows "Added material MAT-0001 OPC Cement (bag)" | TC-144 | Pending |
| TC-145 | Edit, deactivate, view-only roles | PO edits Sand to Ravi Sand, Deactivate; PM-A opens Materials; supervisor opens `/dashboard/procurement/materials` | Code unchanged; inactive shown last as Inactive; PM-A sees the list without the form or buttons; supervisor gets Access Denied | TC-145 | Pending |
| TC-146 | Add a supplier | PO → Suppliers → Add Bismillah Traders (Rawalpindi, 0300-5551234, OPC Cement); add it again; add one with phone 12345 and no material | SUP-0001 with OPC Cement; duplicate name refused; "Enter a mobile number like 0300-5551234." and "Choose at least one material." | TC-146 | Pending |
| TC-147 | Supplier materials and deactivation | Edit SUP-0001 and try to tick the inactive Ravi Sand (edit the form), then deactivate the supplier; PM-A opens the supplier | Inactive material refused; supplier shows Inactive; profile lists materials and says purchase and rate history are not live yet; PM-A has no Edit or Deactivate | TC-147 | Pending |
| TC-148 | Equipment register | PO → Equipment → Add Concrete mixer (Owned) and Crane 20 ton (Rented, no rent, then 25000); open the mixer → Report Breakdown "Drum motor burnt in store" → Mark Repaired "Motor rewound" | Rented without rent refused; EQ-0001 / EQ-0002; mixer Under repair then Available; history shows Repaired and Breakdown with PO's name; retire is refused while under repair | TC-148 | Pending |
| TC-149 | Register permissions and retire | PM-A opens an equipment record; PO retires the crane and returns it to service | PM-A has no forms; retired crane shows Retired and leaves the allocation list until returned | TC-149 | Pending |
| TC-150 | Allocate equipment to a task (FR-10) | PM-A → project A → Foundation pour → Team → Assign Equipment: mixer 1–5 Feb; Plinth walls: mixer 5–8 Feb, then 9–8 Feb, then 6–8 Feb; supervisor opens the same tab | Allocation listed with dates and "allocated by"; overlap refused "busy from 2027-02-01 to 2027-02-05"; end before start refused; 6–8 Feb saved; mixer status In use; supervisor sees the list but no Assign or Release; the old demo Equipment tab is gone | TC-150 | Pending |
| TC-151 | Other projects see dates only | PM-B → project B → Basement excavation → Team → choose the mixer; PM-B opens the mixer record; PO opens it | PM-B sees "is already booked: … Another project" and Task Bookings as "Another project" without task or PM names; PO sees both task names with links | TC-151 | Pending |
| TC-152 | Release and repair rules | PM-A releases the mixer from Foundation pour, then from Plinth walls; PO reports a crane breakdown; PM-A opens Assign Equipment | After the first release the mixer stays In use, after the second it is Available; released rows stay under "Released equipment" with who released; the crane (under repair) is not in the list | TC-152 | Pending |
| TC-153 | Supervisor reports a breakdown on an allocated machine | PM-A allocates the mixer to Plinth walls; supervisor → Issue and Delay Reports → Equipment breakdown → Plinth walls | Equipment list shows "EQ-0001 Concrete mixer" and "Other equipment (not in the register)"; after saving, message says the mixer is now under repair; register history shows a Breakdown by the supervisor with the issue code; choosing Other asks for a name (e.g. Vibrator V-02) and does not touch the register; Task Readiness of Plinth walls shows the issue as a warning | TC-153 | Pending |
| TC-154 | Repaired, issues stay open | PO → mixer → Mark Repaired "False alarm: belt was loose" | Message: back in use and "2 site issues are still open"; the supervisor still sees them and resolves one with a note | TC-154 | Pending |
| TC-155 | Officer breakdown raises site issues | PM-A books the crane on Plinth walls, PM-B on Basement excavation; PO reports the crane broken | Message lists the new issue on Plinth walls only (project B is in planning); the supervisor sees it in Issue and Delay Reports, reported by the PO, description starting "EQ-0002 Crane 20 ton broke down" | TC-155 | Pending |
| TC-156 | Breakdown leads to a delay report | After TC-153, supervisor → Report a Delay on Plinth walls | The open Equipment breakdown issue is offered as a related record (existing Module 9 behaviour) | — (manual only) | Pending |
| TC-157 | Screens and layout | 390 px and 900 px: Materials, Suppliers, Equipment list and detail, Task Details Team tab; Procurement dashboard | Forms stack and stay usable; filters and result counts work; dashboard shows Materials, Suppliers and Equipment cards; no DEMO notice on these three screens; Stock, MR, PO, GRN and Rate Log still show their demo notice | — (manual only) | Pending |
| TC-158 | Regression | Re-run Part L TC-116 (site issue warning) and TC-120 (delay suggestions) and Part K site issues | Site issues without equipment behave as before; readiness and delay screens unchanged | Part K / L integration scenarios | Pending |

### M-Automated checks
- [ ] `npm test` passes 111 tests.
- [ ] `npm run test:integration` (database name ending in `_test`, migrations applied) passes 51 scenarios.
- [ ] `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate --config ./prisma7.config.ts` and `npm run build` finish without errors.

---

## Part N — BOQ, cost baseline and budget changes (feature/boq-cost-baseline)

Run `npx prisma migrate deploy --config ./prisma7.config.ts` first (adds `20270102090000_add_material_rates`,
`20270102091000_add_boq`, `20270102092000_add_budget_changes`).

Accounts: Procurement Officer (PO), PM, Site Supervisor, the project's Client and a second Client (not on the
project). Project **Ali Residency** is in **Planning**, has the Client linked, the PM, supervisor, client and PO
as members, a phase with task **Footing PCC**, and materials OPC Cement (bag) and Sand (cft) from Part M.

**Rules used.** The PM prepares the BOQ and submits it; the project's **Client** approves and locks it (cost
baseline) or requests changes. A project becomes **Active** only when the plan is approved **and** the BOQ is
locked. After locking, the Site Supervisor or PM raises budget changes; the PM decides; if the new total would be
more than **10%** above the Client-approved v1, the Client must approve it too. The Client is informed through the
**Budget Change Summary**; rejected requests are not shown to the Client.

"Automated" names the scenario in `tests/integration/boq-flow.test.mts`. Every **Manual status** is **Pending**.

| TC | Scenario | Steps | Expected result | Automated | Manual status |
|---|---|---|---|---|---|
| TC-159 | Rate log | PO → Procurement → Rate Log: cement 1400 (1 Jan), 1600 without note, 1600 with note, 1650; sand 90; PM opens the page | 1600 without note refused ("more than 10% … Add a note"); history shows +14.3% in red; Latest Rates shows cement 1650; PM sees no form | TC-159 | Pending |
| TC-160 | Prepare the draft BOQ | PM → Project → BOQ and Estimated Cost → Add BOQ Item: FD-01 Foundation PCC 100 cft, cement 0.1 bag, 2% wastage (rate fills 1650), labour 120, other 30, task Footing PCC; EX-01 excavation 1000 cft labour 40 other 10; EW-01 lump sum 50,000 + 20,000; try FD-01 again and code "X1" | Preview and saved FD-01 = PKR 31,830 (material 16,830); EW-01 unit LS = 70,000; duplicate code and bad code refused; status Draft v1; Estimated Cost shows totals, cost per sq ft and the split chart | TC-160 | Pending |
| TC-161 | Who can edit or see the draft | Supervisor and Client open the BOQ; PM removes EX-01 and adds it again | Supervisor sees items without Add / Edit / Remove; Client sees "The Project Manager is preparing the BOQ" and no items; remove and re-add work for the PM | TC-161 | Pending |
| TC-162 | Plan approval alone | Set the supervisor on every task, PM approves the plan | Message says the project becomes active when the Client locks the BOQ; project stays **Planning**; overview box shows schedule approved, cost baseline not yet | TC-162 | Pending |
| TC-163 | Submit, request changes, approve and lock | PM adds FD-09 with no rate → Submit (refused "no rate yet: FD-09"), removes it, submits; PM tries to add an item; Client requests changes without a note, then with "Use 5% wastage on cement"; PM edits FD-01 to 5% and submits again; second Client opens the project; Client chooses Approve and Lock | PM cannot edit while waiting; note required; draft shows the Client's note; second Client gets Access Denied; after locking the message says both baselines are approved and the project is now **Active**; cost baseline PKR 152,325; BOQ cannot be edited any more ("budget change request") | TC-163 | Pending |
| TC-164 | Old active project | Open an Active project that has no locked BOQ (created before this branch) | Overview and BOQ show **"Cost baseline not approved"**; status stays Active; progress and site work continue; submitting without a linked client says to ask the Administrator | TC-164 | Pending |
| TC-165 | Change within the limit | Supervisor → Budget Changes: EX-01 −60,000 (refused), 0 (refused), +12,000 "Rock at 6 ft needs a breaker"; Client opens Budget Changes; PM approves | Request BCR-0001 "Waiting for PM"; Client does not see it; after approval Versions show v2 Locked (Budget change BCR-0001) and v1 Archived; BOQ shows v2 PKR 164,325 and EX-01 "Approved budget changes: +12,000" | TC-165 | Pending |
| TC-166 | PM rejects | PM raises EW-01 +8,000, rejects without a reason, then with "Not in scope"; Client opens Budget Changes | Reason required; BCR-0002 Rejected in "Decided Requests"; the Client never sees it | TC-166 | Pending |
| TC-167 | Above 10% goes to the Client | Supervisor raises FD-01 +5,000; PM approves (form warns it goes to the Client); second Client tries; Client approves | Status "Waiting for Client"; BOQ stays v2 until the Client approves; then v3 PKR 169,325 | TC-167 | Pending |
| TC-168 | Budget Change Summary | Raise EW-01 +30,000, PM approves (goes to Client), Client rejects with a note; Client and PM open Budget Changes | Client summary: Approved BOQ v1 152,325, BCR-0001 +12,000 approved by the PM, BCR-0003 +5,000 approved by the Client, current 169,325 (+17,000, +11.2%), Client approval above 167,558; Client does not see BCR-0002 or BCR-0004; PM sees all four | TC-168 | Pending |
| TC-169 | Client project page | Client opens the project | "BOQ and Estimated Cost" card with approval text; Client can open BOQ, Estimated Cost, Versions and Budget Changes but no other cost screens | — (manual only) | Pending |
| TC-170 | Audit trail | Admin → Audit Logs after TC-168 | Entries for rates, BOQ items, submission, changes requested, approve and lock, project activated, each budget request and decision, and each new BOQ version | — (manual only) | Pending |
| TC-171 | Layout | 390 px and 900 px: BOQ item form with 3 material lines, BOQ list, decision forms, Budget Changes, Rate Log | Forms stack; rate lines stay usable; numbers readable; no DEMO notice on these screens; Cost Reports, Costs and Client Billing still show their demo notice | — (manual only) | Pending |
| TC-172 | Regression | Re-run Part M TC-150 to TC-155 and Part L TC-116/TC-120 on a project activated through TC-163 | Equipment, site issues, readiness and delays behave as before | Part L / M integration scenarios | Pending |

### N-Automated checks
- [ ] `npm test` passes 117 tests.
- [ ] `npm run test:integration` (database name ending in `_test`, migrations applied) passes 61 scenarios.
- [ ] `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate --config ./prisma7.config.ts` and `npm run build` finish without errors.

