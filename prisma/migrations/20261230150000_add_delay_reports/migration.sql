-- Module 9: delay reports and cause links (reporting).

-- CreateEnum
CREATE TYPE "DelayCauseType" AS ENUM ('MATERIAL_SHORTAGE', 'LATE_PURCHASE_ORDER', 'LATE_APPROVAL', 'INCOMPLETE_PREDECESSOR', 'UNAPPROVED_DRAWING', 'FAILED_INSPECTION', 'INSUFFICIENT_WORKFORCE', 'UNANSWERED_RFI', 'EQUIPMENT_BREAKDOWN', 'WEATHER', 'OTHER');

-- CreateEnum
CREATE TYPE "DelayStatus" AS ENUM ('REPORTED', 'CONFIRMED', 'DISMISSED', 'RESOLVED');

-- CreateEnum
CREATE TYPE "DelayRecordType" AS ENUM ('TASK', 'SITE_ISSUE', 'INSPECTION', 'ASSIGNMENT');

-- CreateEnum
CREATE TYPE "DelayLinkStatus" AS ENUM ('SUGGESTED', 'CONFIRMED', 'REMOVED');

-- CreateTable
CREATE TABLE "delay_reports" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "reportedById" TEXT NOT NULL,
    "causeType" "DelayCauseType" NOT NULL,
    "description" TEXT NOT NULL,
    "estimatedDays" INTEGER NOT NULL,
    "status" "DelayStatus" NOT NULL DEFAULT 'REPORTED',
    "siteIssueId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "delay_reports_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "delay_cause_links" (
    "id" TEXT NOT NULL,
    "delayId" TEXT NOT NULL,
    "causeType" "DelayCauseType" NOT NULL,
    "recordType" "DelayRecordType" NOT NULL,
    "recordId" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "detail" TEXT NOT NULL,
    "ownerLabel" TEXT,
    "status" "DelayLinkStatus" NOT NULL DEFAULT 'SUGGESTED',
    "suggested" BOOLEAN NOT NULL DEFAULT true,
    "evidenceSnapshot" JSONB NOT NULL,
    "addedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delay_cause_links_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "delay_reports_taskId_idx" ON "delay_reports"("taskId");

-- CreateIndex
CREATE INDEX "delay_reports_status_idx" ON "delay_reports"("status");

-- CreateIndex
CREATE INDEX "delay_reports_reportedById_idx" ON "delay_reports"("reportedById");

-- CreateIndex
CREATE UNIQUE INDEX "delay_reports_projectId_code_key" ON "delay_reports"("projectId", "code");

-- CreateIndex
CREATE INDEX "delay_cause_links_delayId_idx" ON "delay_cause_links"("delayId");

-- CreateIndex
CREATE UNIQUE INDEX "delay_cause_links_delayId_recordType_recordId_key" ON "delay_cause_links"("delayId", "recordType", "recordId");

-- AddForeignKey
ALTER TABLE "delay_reports" ADD CONSTRAINT "delay_reports_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_reports" ADD CONSTRAINT "delay_reports_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_reports" ADD CONSTRAINT "delay_reports_reportedById_fkey" FOREIGN KEY ("reportedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_reports" ADD CONSTRAINT "delay_reports_siteIssueId_fkey" FOREIGN KEY ("siteIssueId") REFERENCES "site_issues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_cause_links" ADD CONSTRAINT "delay_cause_links_delayId_fkey" FOREIGN KEY ("delayId") REFERENCES "delay_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_cause_links" ADD CONSTRAINT "delay_cause_links_addedById_fkey" FOREIGN KEY ("addedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
