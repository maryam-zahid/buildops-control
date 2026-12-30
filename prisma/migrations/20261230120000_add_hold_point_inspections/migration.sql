-- G5: hold-point inspection before task completion.

-- AlterEnum
ALTER TYPE "TaskStatus" ADD VALUE 'AWAITING_INSPECTION' BEFORE 'COMPLETED';

-- CreateEnum
CREATE TYPE "InspectionPurpose" AS ENUM ('HOLD_POINT');

-- CreateEnum
CREATE TYPE "InspectionResult" AS ENUM ('PASS', 'FAIL');

-- CreateTable
CREATE TABLE "inspections" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "taskId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "purpose" "InspectionPurpose" NOT NULL DEFAULT 'HOLD_POINT',
    "attempt" INTEGER NOT NULL,
    "result" "InspectionResult" NOT NULL,
    "notes" TEXT,
    "failureReason" TEXT,
    "inspectorId" TEXT NOT NULL,
    "inspectedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "verifiedQuantityAtInspection" DOUBLE PRECISION NOT NULL,
    "progressPercentAtInspection" DOUBLE PRECISION NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "inspections_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "inspections_taskId_idx" ON "inspections"("taskId");

-- CreateIndex
CREATE INDEX "inspections_inspectorId_idx" ON "inspections"("inspectorId");

-- CreateIndex
CREATE UNIQUE INDEX "inspections_projectId_code_key" ON "inspections"("projectId", "code");

-- CreateIndex
CREATE UNIQUE INDEX "inspections_taskId_purpose_attempt_key" ON "inspections"("taskId", "purpose", "attempt");

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "inspections" ADD CONSTRAINT "inspections_inspectorId_fkey" FOREIGN KEY ("inspectorId") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
