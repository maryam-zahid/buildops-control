-- Equipment breakdowns: link site issues to register machines and
-- register history events to the site issue that caused them.

-- AlterTable
ALTER TABLE "site_issues" ADD COLUMN "equipmentId" TEXT;

-- AlterTable
ALTER TABLE "equipment_events" ADD COLUMN "siteIssueId" TEXT;

-- CreateIndex
CREATE INDEX "site_issues_equipmentId_idx" ON "site_issues"("equipmentId");

-- AddForeignKey
ALTER TABLE "site_issues" ADD CONSTRAINT "site_issues_equipmentId_fkey" FOREIGN KEY ("equipmentId") REFERENCES "equipment"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "equipment_events" ADD CONSTRAINT "equipment_events_siteIssueId_fkey" FOREIGN KEY ("siteIssueId") REFERENCES "site_issues"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
