-- Module 2/3 completion: schedule baseline, actual dates,
-- corrected progress status, daily report fields and site issues.

-- AlterEnum
ALTER TYPE "ProgressReportStatus" ADD VALUE 'CORRECTED';

-- CreateEnum
CREATE TYPE "SiteIssueType" AS ENUM ('DELAY', 'EQUIPMENT_BREAKDOWN', 'SHORTAGE', 'OTHER');

-- CreateEnum
CREATE TYPE "SiteIssueStatus" AS ENUM ('OPEN', 'RESOLVED');

-- AlterTable
ALTER TABLE "projects" ADD COLUMN     "baselineSetAt" TIMESTAMP(3),
ADD COLUMN     "baselineVersion" INTEGER NOT NULL DEFAULT 0;

-- AlterTable
ALTER TABLE "tasks" ADD COLUMN     "actualFinish" DATE,
ADD COLUMN     "actualStart" DATE,
ADD COLUMN     "baselineEnd" DATE,
ADD COLUMN     "baselineStart" DATE;

-- AlterTable
ALTER TABLE "daily_site_reports" ADD COLUMN     "remarks" TEXT,
ADD COLUMN     "weather" TEXT,
ADD COLUMN     "workPerformed" TEXT;

-- CreateTable
CREATE TABLE "site_issues" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "taskId" TEXT,
    "type" "SiteIssueType" NOT NULL,
    "description" TEXT NOT NULL,
    "equipmentName" TEXT,
    "estimatedDelayDays" INTEGER,
    "status" "SiteIssueStatus" NOT NULL DEFAULT 'OPEN',
    "reportedById" TEXT NOT NULL,
    "resolvedById" TEXT,
    "resolvedAt" TIMESTAMP(3),
    "resolutionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "site_issues_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "site_issues_taskId_idx" ON "site_issues"("taskId");

-- CreateIndex
CREATE INDEX "site_issues_status_idx" ON "site_issues"("status");

-- CreateIndex
CREATE INDEX "site_issues_reportedById_idx" ON "site_issues"("reportedById");

-- CreateIndex
CREATE UNIQUE INDEX "site_issues_projectId_code_key" ON "site_issues"("projectId", "code");

-- AddForeignKey
ALTER TABLE "site_issues" ADD CONSTRAINT "site_issues_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_issues" ADD CONSTRAINT "site_issues_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_issues" ADD CONSTRAINT "site_issues_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "site_issues" ADD CONSTRAINT "site_issues_resolvedById_fkey" FOREIGN KEY ("resolvedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
