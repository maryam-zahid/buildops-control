# Manual Testing Checklist — Modules 1–3

Create one user per role from **Admin → Users** first: Project Manager, Site Supervisor, two Workers, Client.

## Admin
- [ ] Admin dashboard shows "Project Access" as Available and opens `/dashboard/admin/projects`.
- [ ] Admin → Project Access lists every project with its member count.
- [ ] Add the supervisor and both workers to a project. Adding an administrator is refused.
- [ ] Removing the project client is refused; removing a worker who still has an active task assignment is refused.
- [ ] Every add/remove appears in Audit Logs.
- [ ] My Tasks / Verification Queue / Daily Site Reports show the role notice ("Administrators cannot submit or verify site progress").

## Project Manager
- [ ] Create a project with a client. The PM and the client are members automatically (check Project Access).
- [ ] End date before start date is rejected with a field error.
- [ ] Add client requirements; editing one increases its revision number.
- [ ] Create phases and tasks (duration, planned effort, quantity + unit, hold point, drawing reference).
- [ ] Add dependencies. A dependency that creates a cycle is rejected.
- [ ] Schedule page: Gantt bars follow dependencies, critical tasks are highlighted, today line is visible.
- [ ] Task details show ES/EF/LS/LF/float. Enter the D1 network (A–K) and confirm 32 weeks and critical path A-B-C-E-F-H-I-J-K.
- [ ] Set a site supervisor on each task. Assign workers.
- [ ] PM dashboard numbers match the project list; overdue critical tasks appear in the card.

## Worker
- [ ] My Tasks lists only tasks with an active assignment.
- [ ] Submit progress with 1–3 photos. More than 3 photos, a file over 3 MB or a non-image file is rejected.
- [ ] Quantity above the remaining planned quantity is rejected.
- [ ] The submission appears in My Submissions as "Submitted"; progress percent does not change yet.
- [ ] A worker who is not assigned cannot open another task's submit page.
- [ ] Opening a photo URL while signed in as an unrelated worker is refused.

## Site Supervisor
- [ ] Supervised Tasks lists only tasks where this user is the supervisor.
- [ ] Assign and unassign workers on own tasks; another supervisor's task is refused.
- [ ] Verification Queue shows pending reports, oldest first.
- [ ] Verify → task verified quantity and percent increase; task becomes In Progress or Completed.
- [ ] Correct quantity → only the corrected amount counts.
- [ ] Request evidence → worker sees "Evidence Requested", adds photos, report returns to the queue.
- [ ] Reject → progress unchanged, worker sees the feedback.
- [ ] Reject / Correct / Request evidence without feedback is refused.
- [ ] Save a daily site report; saving again for the same project and date updates it.

## Client
- [ ] Client dashboard shows only their projects with verified progress.
- [ ] Project progress page: project percent, planned vs verified S-curve, phase and floor progress.
- [ ] Client cannot open edit, task management or site screens (access denied).

## Calculations
- [ ] `npm test` passes (9 tests).
