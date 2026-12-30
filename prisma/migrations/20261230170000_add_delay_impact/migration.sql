-- Module 9: schedule impact recorded when a delay is confirmed.

-- AlterTable
ALTER TABLE "delay_reports" ADD COLUMN     "confirmedAffectedCount" INTEGER,
ADD COLUMN     "confirmedImpactDays" INTEGER,
ADD COLUMN     "confirmedTaskFloat" INTEGER;
