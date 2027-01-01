# Frontend Coverage — BuildOps Control

Branch `feature/frontend-completion`, consolidated cycle on top of `59a9ac7` (22 Dec 2026).
Measured against the 55-screen catalogue in the Frontend Completion Plan (proposal, SRS and D1).

## 1. Summary

| | Before this cycle (59a9ac7) | After this cycle |
|---|---|---|
| Complete screens | 21 of 55 (38%) | **55 of 55 (100%)** |
| Partial screens | 11 | 0 |
| Missing screens | 23 | 0 |
| Automated tests | 31 | 53 |

**How "complete" is counted.** A screen is complete when its UI, interactions, validation, empty and filtered-empty states and responsive layouts are implemented.

**Data sources.**
- Live screens keep their real database data.
- Every workflow without a backend runs on typed, project-scoped demo data that is shared across screens.
- Demo screens and panels always show a DEMO notice or badge, and they never claim that anything was saved.

**Backend.** The backend share is unchanged at about 30%. This cycle added no migrations, no new dependencies and no service changes.

## 2. Screen-by-screen coverage matrix

Status legend:
- **Live**: real database data.
- **Live + demo**: a live screen with separate panels or columns marked DEMO (Decision D3).
- **Demo**: the whole page body uses shared demo data.

Routes are relative to `/dashboard`.

| ID | Module | Screen | Roles (actions) | Route | Status | Implemented interactions |
|---|---|---|---|---|---|---|
| C1 | M1 | Login | All | `/sign-in` | Live | Clerk sign-in |
| C2 | M1 | App frame | All | layout | Live | Permission-filtered sidebar, drawer, search, AppBrand, notification bell (E4) |
| A1 | M1 | Admin Dashboard | Admin | `/` | Live | Statistics, module cards |
| A2 | M1 | User List | Admin | `/admin/users` | Live | Search, filters, activate/deactivate |
| A3 | M1 | Add / Edit User | Admin | `/admin/users/create`, `/[userId]/edit` | Live | Validated form |
| A4 | M1 | Role & Project Access | Admin | `/admin/projects`, `/admin/permissions` | Live | Members, PM assignment, permissions (new keys listed) |
| A5 | M1/M10 | Audit Logs | Admin | `/admin/audit-logs` | Live | Filters, details |
| P1 | Cross | PM Dashboard | PM | `/` | Live + demo | Live stats, overdue critical tasks, **live mini S-curve**; demo cost figures, pending approvals, readiness |
| P2 | M2 | Projects | Admin, PM, members | `/projects` | Live | Search, filter |
| P3 | M2 | Project Setup | Admin, PM | `/projects/create`, `/[id]/edit` | Live | Validated form |
| P4 | M2/M7 | Client Requirements | PM edits; members view | `/projects/[id]/requirements` | Live | Revisions |
| P5 | M2 | WBS & Task List | PM, members | `/projects/[id]/tasks` | **Live** | Readiness column from the live engine (first reason on hover) |
| P6 | M2 | Task Details | PM, Supervisor, Admin | `/projects/[id]/tasks/[taskId]` | Live + demo | Tabs: Overview (with hold-point inspection), Dependencies, Team (**with live Equipment allocation, FR-10**), Progress, **Readiness** (live); Materials, Drawing, Quality (demo) |
| P7 | M2 | Gantt Chart | PM, members | `/projects/[id]/schedule` | Live | **Week / Month zoom** |
| P8 | M3 | Progress Dashboard | PM, Admin, Client | `/projects/[id]/progress` | Live + demo | Zone grid and phase → task drill-down (live, grouped in the browser); confirmed delays (demo) |
| P9 | M4/M5/M7 | Approvals | PM decides; Admin views | `/approvals` | Demo | Tabs MR / matched invoices / budget changes / drawings; approve, reject with required reason |
| S1 | Cross | Supervisor Dashboard | Supervisor | `/` | Live + demo | Due inspections, open RFIs, alerts |
| S2 | M3 | Supervised Tasks | Supervisor | `/site/tasks` | **Live** | Live readiness badge; Record Inspection action |
| S3 | M3 | Verification | Supervisor | `/site/verification…` | Live | Verify, correct, reject, request evidence |
| S4 | M3 | Daily Site Report | Supervisor | `/site/daily-reports` | Live + demo | "Received today" panel, Report Issue link; form unchanged |
| S5 | M3/M9 | Issue / Delay Report | Supervisor | `/site/issues` | **Live** | Saved in `SiteIssue`; supervisor resolves issues on supervised tasks |
| W1 | M3 | My Tasks | Worker | `/site/my-tasks` | **Live** | Live readiness badge for own tasks |
| W2 | M3 | Submit Progress | Worker | `/site/my-tasks/[taskId]/submit` | Live | Up to 3 photos (D6) |
| W3 | M3 | My Submissions | Worker | `/site/submissions` | Live | Filter, resubmit evidence |
| W4 | M3/M9 | Issue Report | Worker | `/site/issues` | **Live** | Worker reports on assigned tasks; sees own issues |
| E4 | M10 | Notifications | All | `/notifications` + bell | Demo | (earlier group) |
| R1 | M4 | Procurement Dashboard | Procurement | `/` | Demo | Shortages, approved MRs without PO, open POs (late in red), invoice mismatches, rate alerts — now from shared state |
| R2 | M4 | Stock | Procurement; PM view | `/procurement/stock` | Demo | Ledger, issue/return/wastage/opening; receipts add RECEIVED movements |
| R3 | M4 | Material Requests | Procurement; PM approves in P9 | `/procurement/material-requests…` | Demo | Create PO from approved MR (now enabled) |
| R4 | M4 | Purchase Orders | Procurement; PM views | `/procurement/purchase-orders`, `/new`, `/[poId]` | Demo | List, filters; create from MR with suggested rates; DRAFT → ISSUED → PARTIALLY_RECEIVED → RECEIVED / CANCELLED; print preview |
| R5 | M4 | Goods Receipts | Procurement | `/procurement/goods-receipts`, `/new` | Demo | Accepted + rejected ≤ outstanding; rejection reason; updates PO and stock |
| R0 | M4 | Materials | Procurement manages; PM views | `/procurement/materials` | **Live** | Company-wide catalogue (MAT codes), add / edit / deactivate, filters |
| R6 | M4 | Suppliers | Procurement manages; PM views | `/procurement/suppliers`, `/[supplierId]` | **Live** | Company-wide register (SUP codes), materials supplied, add / edit / deactivate; purchase and rate history say "not live yet" |
| R7 | M4 | Rate Log | Procurement; PM views | `/procurement/rates` | **Live** | Latest rate per material, add rate (optional supplier), change %, > 10% needs a note |
| R8 | M4 | Equipment Register | Procurement manages; PM views | `/procurement/equipment`, `/[equipmentId]` | **Live** | Company-wide (EQ codes), owned / rented with daily rent, breakdown and repair with history, task bookings (other projects show dates only), retire |
| AR1 | M7 | Architect Dashboard | Architect | `/` | Demo | Changes requested, versions under review (whose approval), assigned RFIs with age |
| AR2 | M7 | Requirements (view) | Architect | `/projects/[id]/requirements` | Live | Read-only presentation, dashboard link, Open Drawings |
| AR3 | M7 | Drawings | Architect adds; PM, Client, members view | `/projects/[id]/drawings` | Demo | Discipline/status filters, add drawing |
| AR4 | M7 | Drawing Detail & Review | Architect, PM, Client | `/projects/[id]/drawings/[drawingId]` | Demo | Preview, versions, PM + Client approval, upload version, approve / request changes, revision history, linked tasks |
| CL1 | M3/M9 | Client Progress | Client | `/`, `/projects/[id]/progress` | **Live** | Confirmed delays summary: cause and project impact, no internal links or owners |
| CL2 | M7 | Client Drawing Approval | Client | same as AR4 | Demo | Approve / request changes only; mobile layout |
| CL3 | M5 | Client Invoices & Payments | Client | `/projects/[id]/invoices` | Demo | Read-only list and status |
| Q1 | M6 | Inspection Checklist | Supervisor | `/projects/[id]/inspections`, `/new` | Demo | Fixed checklist OK / Not OK, auto PASS/FAIL, defects on FAIL, photos (not uploaded) |
| Q2 | M6 | Defects & Re-inspection | Supervisor, PM | `/projects/[id]/inspections/defects` | Demo | Age, re-inspect opens Q1; PASS resolves defects |
| Q3 | M6 | RFIs | Supervisor/PM raise; Architect/PM answer | `/projects/[id]/rfis`, `/new` | Demo | Status and blocking filters, raise form |
| Q4 | M6 | RFI Detail | Same | `/projects/[id]/rfis/[rfiId]` | Demo | Answer, close, follow-up; RAISED → ANSWERED → CLOSED |
| E1 | M8 | Readiness Board | PM, Supervisor, Admin | `/projects/[id]/readiness` | **Live (hybrid)** + demo section | Live board: counts (blocked, at risk, live checks passed, fully ready, unevaluated checks), 14-day look-ahead, status filter, six checks with evidence links; materials, blocking RFI and referenced drawings "Not evaluated", no predecessors / no drawing reference "Not applicable"; READY with unevaluated checks shown as "Live checks passed · N not evaluated"; the earlier demo board stays in a collapsible DEMO section |
| E2 | M9 | Delay Reports | PM, Supervisor, Admin | `/projects/[id]/delays` | **Live** | Register with review counts and confirmed / suggested cause counts |
| E3 | M9 | Delay Chain | PM (review); Supervisor, Admin (read) | `/projects/[id]/delays/[delayId]` | **Live** | Confirm / remove links (note), add project records, evidence changes, confirm / dismiss, corrective action, resolve, schedule impact and affected successors, legal note |
| K1 | M5 | BOQ & Baseline | PM prepares; Client approves; others view | `/projects/[id]/boq` (+ `/summary`, `/versions`) | **Live** | Rate analysis, task link, submit, Client Approve & Lock / Request changes, versions, estimated cost |
| K2 | M5 | Budget Change Request | Supervisor, PM raise; PM decides; Client above the limit | `/projects/[id]/budget-changes` | **Live** | New locked version on approval, Budget Change Summary for the Client; the P9 Approvals tab is still demo |
| K3 | M5 | Supplier Invoices & Three-Way Match | Procurement; PM approves in P9 | `/finance/supplier-invoices`, `/new`, `/[invoiceId]` | Demo | Match badge, record form with live match, per-line match view, void with reason |
| K4 | M5 | Payments | Procurement | `/finance/payments` | Demo | Approved-for-payment list, record payment (method, reference, date), "record only, no bank transfer" note, history |
| K5 | M5 | Labour and Other Costs | PM | `/projects/[id]/costs` | Demo | Entry form vs item budget, list; marked "awaiting team approval" (D5) |
| K6 | M5 | Client Invoices | PM | `/projects/[id]/client-invoices` | Demo | UNPAID / PAID / OVERDUE, new invoice, record client payment |
| K7 | M5 | Cost Reports (5) | PM, Admin | `/projects/[id]/cost-reports` | Demo | Budget vs committed vs actual, price variance, rate trend, supplier payables, client billing and cash flow; phase and date filters; PDF / Excel export shown as demo |

BOQ sub-screens B1–B10 were delivered with K1 and K2 in the earlier group.

## 3. Shared demo state

`DemoProjectDataProvider` keeps three slices per project, in memory only.

**Slices**

| Slice | Contents | Used by |
|---|---|---|
| `cost` | BOQ items, versions and budget changes | K1, K2, B1–B7, P9, K5, K7, P1 |
| `procurement` | Stock ledger, material requests, suppliers, rate log, purchase orders, goods receipts, equipment, supplier invoices, payments | R1–R8, K3, K4, P9, S4, readiness |
| `records` | Drawings, inspections, defects, RFIs, delay reports, cost entries, client invoices | AR*, CL*, Q*, E*, K5, K6, K7, dashboards |

**Cross-screen effects**

- **Receipts:** a goods receipt adds stock and updates the PO.
- **Purchase orders:** creating a PO from a request sets the request to Ordered; cancelling the PO sets it back to Approved.
- **Approvals:** an approval in P9 shows on the BOQ, Payments, Purchase Orders and Drawings screens.
- **Readiness:** readiness is recalculated from stock, open purchase orders, approved requests, drawings, RFIs, equipment and defects.

**Consistency.** Codes and figures stay consistent across modules, and tests check them:

- The seven-day need equals the needs of the upcoming sample tasks.
- Every RECEIVED movement matches a goods receipt.
- Approved invoices are matched.
- BCR-004 references RFI-012, which drawing S-03 v3 answers.
- DR-0003 references PO-0014 and the CM-02 breakdown.

## 4. File inventory (changed and new since 59a9ac7)

104 files: 81 new and 23 changed.

| Area | Files | Purpose |
|---|---|---|
| Shared UI | `components/ui/data-list.tsx`, `tabs.tsx`, `detail-list.tsx`, `status-flow.tsx`, `history-list.tsx`, `inputs.tsx`, `filter-controls.tsx` | Responsive card/table list, accessible tabs, label/value grid, workflow steps, dated history, form inputs, filter controls |
| Charts | `components/charts/bar-chart.tsx`, `line-chart.tsx` | Inline SVG charts (no library) |
| Page frames | `components/layout/demo-page.tsx` | `ProjectDemoPage` and `PickerDemoPage`: real permission, membership and role checks plus DEMO notice |
| Rules (pure, tested) | `lib/purchasing.ts`, `lib/project-rules.ts`, `lib/dates.ts` | PO transitions, receipts, three-way match, payments, equipment, rate alerts; drawing approval, inspection result, RFI flow, readiness, delays, billing, cost entries; dates |
| Types | `types/procurement.types.ts` (changed), `types/project-records.types.ts`, `types/demo-task.types.ts` | D1-shaped contracts |
| Demo data | `demo/procurement.ts` (changed), `demo/project-records.ts`, `demo/readiness.ts`, `demo/tasks.ts`, `demo/cost-reports.ts` | Fixtures, selectors and transitions |
| State | `components/demo/demo-project-data-provider.tsx` (changed) | New `records` slice, `useProjectRecordsDemo`, `useReadinessDemo` |
| Procurement II | `components/purchasing/*` (8 files) and 9 pages under `procurement/` | R4–R8 |
| Projects | `components/drawings/*`, `quality/*`, `readiness/*`, `delays/*` and 12 pages under `projects/[projectId]/` | AR3, AR4, CL2, Q1–Q4, E1–E3, readiness badges and task demo tabs |
| Finance | `components/finance/*` (7 files), 5 finance/approval pages and 4 project pages | K3–K7, CL3, P9 |
| Dashboards | `components/dashboards/demo-panels.tsx`; PM, supervisor, architect, client and procurement dashboards (changed) | P1, S1, AR1, CL1–CL3 panels; feature cards now link |
| Upgrades | `tasks/task-plan.tsx`, `site/site-task-list.tsx`, `tasks/task-tabs.tsx`, task detail page, `site/received-today.tsx`, daily reports page, `progress/progress-drilldown.tsx`, `progress/confirmed-delays.tsx`, progress page, `tasks/gantt-chart.tsx`, requirements page, project page | P5, S2, W1, P6, S4, P8, CL1, P7, AR2, project workspace |
| Constants | `constants/permissions.ts`, `constants/navigation.ts`, `permissions/permission-management.tsx` | Keys DRAWING_VIEW, QUALITY_VIEW, READINESS_VIEW, DELAY_VIEW, APPROVAL_VIEW (D1); Approvals, Procurement and Finance menus |
| Earlier screens | `procurement/procurement-overview.tsx`, `procurement/material-request-detail.tsx` | R1 from live demo records; Create PO enabled |
| Tests | `tests/purchasing.test.mjs`, `tests/project-rules.test.mjs`, `tests/demo-data.test.mjs` (changed) | 22 new tests (53 in total) |
| Docs | `docs/manual-testing-checklist.md` (Part J), `docs/frontend-coverage.md` | Checklist, this matrix |

## 5. Decisions applied

- **D1 (permission keys):** the five remaining view keys are added in constants only. RolePermission stores keys as text, so no migration is needed.
- **D3 (demo values on live screens):** demo values appear only as separate panels or columns marked DEMO. Live numbers are never mixed with demo ones.
- **D4 (zone grid):** the zone grid is grouped in the browser from the existing task list, so `progress.service.ts` was not changed. It is shown to roles that can view tasks, which excludes the Client.
- **D5 (K5 Labour and Other Costs):** the screen is built and labelled "awaiting team approval".
- **D6 (photos on W2):** unchanged at 1–3 photos.

## 6. Known limitations

1. **Demo data is session-only.** All demo state lives in memory per browser tab and resets on reload. No demo action writes to the database, localStorage or a Server Action.
2. **Sample tasks.** Readiness, inspections, RFIs and delays use the sample tasks T-21 … T-41. On live task screens:
   - A live task with the same name as a sample task shows that task's result.
   - Any other live task shows a stable sample result marked DEMO.
3. **Demo identities.** Demo names (for example Sana Rafiq, Hamza Javed) do not change with the signed-in user. Actions are allowed by role, not by name.
4. **Files and exports.** Drawing files and inspection photos are not uploaded; only the file name or count is shown. PDF and Excel exports are demo messages.
5. **Payments.** Payments are records only; no bank transfer is made or simulated.
6. **Contract value.** The contract value used for client billing (PKR 48,000,000) is a demo figure. It is separate from the BOQ baseline (about PKR 42.0 M).
7. **Phase allocation in K7.** Material commitments and payments are shared over phases by each material's share of the BOQ. A real implementation would link PO lines to BOQ items.
8. **Date-dependent statuses.** "Late", "overdue" and "due inspection" use today's date in Asia/Karachi. On later dates more items show as late.
9. **Not run in this workspace.** `next build`, ESLint and a browser check could not run here (no network or node_modules). `npm test` passes 53 of 53, and a strict TypeScript check of all new files with stubbed framework types shows no errors in the new code.

## 7. Backend integration requirements (to replace demo data)

Each demo module can later be replaced by a Prisma-backed service that returns the same type. Only the import in the page changes.

| Module | D1 entities / migration | Service work | Replaces |
|---|---|---|---|
| M4 Procurement | Material, StockMovement, MaterialRequest, MRItem, Supplier, RateLog, PurchaseOrder, POItem, GoodsReceipt, GRNItem, Equipment, EquipmentAllocation | Ledger totals, MR approval, PO transitions, receipt posting (transaction: GRN + movements + PO status), rate alerts | `demo/procurement.ts` (stock, requests, POs, receipts, suppliers, rates, equipment) |
| M5 CostTrace | BOQ, BOQItem, RateAnalysisLine, BudgetChange, SupplierInvoice, InvoiceItem, Payment, CostEntry (D5), ClientInvoice, ClientPayment | Lock and version BOQ, budget change approval, three-way match on insert, approval gate (MATCHED only), payment records, report queries | `demo/boq.ts`, `demo/cost-state.ts`, invoice and payment parts of `demo/procurement.ts`, `demo/cost-reports.ts`, cost and billing parts of `demo/project-records.ts` |
| M7 Drawings | Drawing, DrawingVersion (+ file storage) | Upload with storage, dual approval, current version | Drawing parts of `demo/project-records.ts` |
| M6 Quality | Inspection (**exists**, live for hold points), InspectionItem, Defect, RFI | Add checklist purposes/types and child tables to the existing `Inspection` model; defect resolution, RFI transitions | Quality and RFI parts of `demo/project-records.ts` |
| M8 Readiness | None (calculated live) | **Done for live data.** When Modules 4, 6 and 7 go live, replace the three "not evaluated" checks in `lib/readiness-engine.ts` with real rules | `demo/readiness.ts` (demo section only) |
| M9 Delays | **Done:** DelayReport, DelayCauseLink | Add PO, MR, drawing and RFI record types to `DelayRecordType` when those modules go live | — |
| M10 Notifications | Notification | Events from the workflows above | `demo/notifications.ts` |

The pure rule files (`lib/stock.ts`, `lib/boq.ts`, `lib/purchasing.ts`, `lib/project-rules.ts`) are framework-free and already tested, so the services can reuse them as they are.

## Module 2/3 completion (feature/module-2-3-completion)

Gaps found by comparing `main` (fddc28f) with the SRS, now closed with one migration
(`20261230090000_complete_planning_site_reporting`):

| Gap | What changed | Main files |
|---|---|---|
| G1 Plan approval and schedule baseline | PM approves the plan on the Schedule page: CPM dates copied to `Task.baselineStart/End`, `Project.baselineVersion` +1, Planning → Active. Re-baseline needs a reason. S-curve planned line and Gantt baseline bars use the baseline | `services/schedule.service.ts`, `components/tasks/plan-approval-panel.tsx`, `components/tasks/gantt-chart.tsx`, `services/progress.service.ts` |
| G2 Project status rules | Site work only on Active projects (reviews and issues also On Hold); planning locked when Completed; Active needs a baseline; Completed needs all tasks completed | `lib/project-status-rules.ts` (+ tests) and the services |
| G3 Actual dates | `Task.actualStart` (earliest verified work date), `Task.actualFinish` (day it reached 100%) | `services/verification.service.ts` |
| G4 Forecast finish | Status-date forward pass (`calculateForecast`) on every read; Schedule page shows expected, baseline and forecast finish and a lateness warning | `lib/cpm.ts` (+ tests), `services/schedule.service.ts` |
| G6 Site issues live | `SiteIssue` table, codes ISS-0001 per project, report and resolve with audit; PM sees and resolves on Site Reports | `services/site-issues.service.ts`, `actions/site-issue.actions.ts`, `components/site/issue-reports.tsx` |
| G7 CORRECTED status | Corrected reports keep their own status and still count in progress | `verification.service.ts`, `constants/project.ts` |
| G8 Work date window | Today or up to 2 days ago | `validations/progress.schema.ts` |
| G9 Daily report fields | Work performed, weather, supervisor remarks | daily report schema, service, form, list |

| G5 Hold-point inspection | New task status AWAITING_INSPECTION; `Inspection` table (one row per attempt, never edited); task supervisor records PASS / FAIL (reason required); PASS → COMPLETED with actual finish; FAIL → IN_PROGRESS, quantities unchanged; dependent tasks blocked until PASS; PM cannot unlock by removing the dependency or changing the hold-point flag or planned quantity | `lib/hold-point.ts` (+ tests), `services/inspections.service.ts`, `actions/inspection.actions.ts`, `components/tasks/hold-point-panel.tsx`, verification, submission and task services |

Migrations: `20261230090000_complete_planning_site_reporting` (G1–G4, G6–G9) and
`20261230120000_add_hold_point_inspections` (G5).

### Why one `Inspection` table (no duplicate structure)

The rest of Module 6 (checklists, defects, RFIs) is still demo-only. The hold-point
inspection uses the table that Module 6 will own: `Inspection` with `purpose =
HOLD_POINT`, attempt number, result, notes, failure reason, inspector and time.
Module 6 will add more purposes or a type column and child tables (`InspectionItem`,
`Defect`) to the same model instead of creating a second inspection table.

### Automated checks

| Check | Result |
|---|---|
| `npm test` (pure rules) | 71 tests pass |
| `npm run test:integration` (real services + PostgreSQL `*_test` database) | 12 scenarios pass |
| `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate`, `npm run build` | No errors |

## Modules 8 and 9: Readiness and Delay Traceability (feature/readiness-delay-traceability)

Base: `48831bf` (origin/feature/module-2-3-completion). Hybrid approach: everything that has live data is
live; checks and causes that need Modules 4, 6 or 7 are shown as "not evaluated" and never change a result.

| Area | Live now | Still demo |
|---|---|---|
| Readiness checks | Predecessors (incl. hold point), assignment (supervisor or workers, SRS option a), failed hold-point inspection; warnings for open site issues, passed start, predecessor forecast, critical task with a predecessor behind plan, missing schedule. Look-ahead: not started and starting within 14 days | Materials, blocking RFI and referenced-drawing approval (shown as "Not evaluated" and counted) |
| Readiness labels | Status rules unchanged; every badge and card shows the unevaluated count: "Blocked · N not evaluated", "At risk · N not evaluated", "Live checks passed · N not evaluated"; plain "Ready" only with nothing unevaluated and no warning. "Not applicable" (no predecessors, no drawing reference) is not counted | — |
| Readiness screens | Board (E1), Task Details tab, badges on task list / My Tasks / Supervised Tasks, project overview counts, PM and supervisor dashboard widgets | Demo board section on E1 |
| Delay reporting | Worker on assigned tasks, supervisor and PM on any task of their project; readiness-suggested causes, related site issue, optional photos; PM gets suggestions for blocked tasks past their planned start | — |
| Delay review | PM confirms / removes / adds links (supervisor links wait as suggestions), evidence changes, confirm / dismiss, corrective action, resolve; summary by cause type with total impact | — |
| Delay impact | CPM re-run: float absorbed, project days lost, affected successors; recorded at confirmation; client summary on Progress and the client dashboard | — |
| Notifications on readiness or delay changes | — | Module 10 (demo) |

Migrations (in order): `20261230150000_add_delay_reports`, `20261230160000_add_delay_review`,
`20261230170000_add_delay_impact`, `20261230180000_add_delay_photos`. No change to readiness tables: readiness is calculated on every request.

New permission: `DELAY_MANAGE` (Project Manager). `DELAY_VIEW` is now also given to Site Supervisors.

### Automated checks (this branch)

| Check | Result |
|---|---|
| `npm test` | 106 tests pass |
| `npm run test:integration` (PostgreSQL `*_test` database) | 39 scenarios pass (12 hold point / site issues + 27 readiness and delays) |
| `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate`, `npm run build` | No errors |

**Full readiness verification as defined in SRS 6.8 is pending live integration** of Modules 4 (materials),
6 (RFIs) and 7 (drawing approval). Until then readiness results cover the live checks only and say so on screen.

Manual browser tests TC-114 to TC-143 are listed in `docs/manual-testing-checklist.md` Part L and are **pending**.

## Stage 1: Master data and equipment (feature/masters-equipment)

Base: `6938026` (origin/main). Company-wide lists for materials, suppliers and equipment; BOQ, material requests,
purchase orders, stock and cost stay project-wise (later stages).

| Area | Live now | Still demo |
|---|---|---|
| Materials (R0, new) | Catalogue with MAT codes, unit list, category; name + unit unique; deactivate instead of delete | Stock, material requests, rate log keep their own demo materials |
| Suppliers (R6) | Register with SUP codes, contact, materials supplied; inactive materials cannot be added (may stay on a supplier that had them) | Purchase history (needs purchase orders), rate history (needs the rate log) |
| Equipment (R8) | Register with EQ codes, owned / rented (daily rent required), Available / In use / Under repair / Retired; breakdown and repair notes in history; bookings list | — |
| Task equipment (FR-10) | PM allocates a machine to a task for a date range from Task Details → Team; no overlaps; nothing under repair or retired; release keeps history | Gantt drag (FR-11) postponed |
| Breakdown ↔ site issue | Supervisor / worker picks an allocated machine in an Equipment breakdown issue → machine under repair + history; officer breakdown raises an issue on every booked task of an active / on-hold project; readiness shows the site issue warning; Mark Repaired says how many issues are still open | — |

Migrations (in order): `20270101090000_add_materials`, `20270101091000_add_suppliers`, `20270101092000_add_equipment`,
`20270101093000_add_equipment_allocations`, `20270101094000_link_equipment_site_issues`.

New permissions: `MATERIAL_MANAGE`, `SUPPLIER_MANAGE`, `EQUIPMENT_MANAGE` (Procurement Officer) and
`EQUIPMENT_ALLOCATE` (Project Manager). Viewing uses the existing `PROCUREMENT_VIEW`.

### Automated checks (this branch)

| Check | Result |
|---|---|
| `npm test` | 111 tests pass |
| `npm run test:integration` (PostgreSQL `*_test` database) | 51 scenarios pass (39 earlier + 12 master data and equipment) |
| `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate`, `npm run build` | No errors |

Manual browser tests TC-144 to TC-158 are listed in `docs/manual-testing-checklist.md` Part M and are **pending**.

## Stage 2: BOQ, cost baseline and budget changes (feature/boq-cost-baseline)

Base: Stage 1 (`feature/masters-equipment`, tree `bc52e18`).

| Area | Live now | Still demo |
|---|---|---|
| Rate Log (R7) | Rates by date and supplier, latest rate, change %, > 10% needs a note | Rate alerts on the Procurement dashboard |
| BOQ drafting (K1) | PM adds items by phase: quantity, material lines (consumption, wastage, rate from the Rate Log), labour and other rates, or lump sum; optional task link; costs from `lib/boq.ts` | — |
| Approve & Lock | PM submits; the project's Client approves and locks (v1 = cost baseline) or requests changes with a note | — |
| Activation | PLANNING → ACTIVE only when the plan is approved **and** the BOQ is locked; already-active projects keep their status and show "Cost baseline not approved" | — |
| Budget changes (K2) | Supervisor / PM raise, PM approves or rejects; above the limit (default 10% over v1) the Client decides; approval creates a new locked version, old one archived | P9 Approvals budget-change tab |
| Budget Change Summary | Approved v1, each approved change with reason and approver, current total, difference, limit; rejected requests hidden from the Client | — |
| Estimated Cost (B1), Versions (B2) | From the live BOQ | Cost reports, cost entries and client billing stay demo |

Migrations (in order): `20270102090000_add_material_rates`, `20270102091000_add_boq`, `20270102092000_add_budget_changes`.

New permissions: `RATE_MANAGE` (Procurement Officer), `BOQ_MANAGE` (PM), `BOQ_APPROVE` (Client),
`BUDGET_CHANGE_REQUEST` (PM, Site Supervisor), `BUDGET_CHANGE_DECIDE` (PM).

### Automated checks (this branch)

| Check | Result |
|---|---|
| `npm test` | 117 tests pass |
| `npm run test:integration` (PostgreSQL `*_test` database) | 61 scenarios pass (51 earlier + 10 BOQ and budget) |
| `npx tsc --noEmit`, `npx eslint .`, `npx prisma validate`, `npm run build` | No errors |

Manual browser tests TC-159 to TC-172 are listed in `docs/manual-testing-checklist.md` Part N and are **pending**.

