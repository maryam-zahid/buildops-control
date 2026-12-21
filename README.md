# BuildOps Control

Construction project management system (Final Year Project).

Stack: Next.js (App Router), React, TypeScript, Tailwind CSS, Prisma with PostgreSQL, Clerk authentication, Zod.

## Implemented modules

| Module | Status |
|---|---|
| M1 Users, roles, permissions and audit logs | Working |
| M2 Projects, requirements, WBS, dependencies, CPM schedule, Gantt chart, progress monitoring | Working |
| M3 Worker progress submission with photos, supervisor verification, daily site reports | Working |
| M4 – M10 | Planned |

Project progress counts **verified quantity only**. Administrators manage project access but cannot submit or verify site progress.

## Setup

1. Copy `.env.example` to `.env` and fill in the PostgreSQL and Clerk values.
2. Install dependencies: `npm install`
3. Generate the Prisma client: `npm run db:generate`
4. Apply migrations:
   `npx prisma migrate dev --config ./prisma7.config.ts`
5. Start the development server: `npm run dev`

## Checks

```bash
npm test            # CPM and progress calculations (node:test)
npx tsc --noEmit
npx eslint .
npm run build
```

## File storage

Progress photos are stored in the local `storage/` folder (ignored by git) and served only through the guarded route `/api/files/progress-photos/[photoId]`. The storage layer is behind the `StorageProvider` interface in `src/lib/file-storage.ts`, so a cloud provider can replace it later.
