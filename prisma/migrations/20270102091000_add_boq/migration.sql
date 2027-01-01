-- Module 5: BOQ versions, items and rate analysis lines.

-- CreateEnum
CREATE TYPE "BoqVersionStatus" AS ENUM ('DRAFT', 'SUBMITTED', 'LOCKED', 'ARCHIVED');

-- CreateTable
CREATE TABLE "boq_versions" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "versionNumber" INTEGER NOT NULL,
    "status" "BoqVersionStatus" NOT NULL DEFAULT 'DRAFT',
    "total" INTEGER NOT NULL DEFAULT 0,
    "createdById" TEXT NOT NULL,
    "submittedAt" TIMESTAMP(3),
    "submittedById" TEXT,
    "decidedAt" TIMESTAMP(3),
    "decidedById" TEXT,
    "decisionNote" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boq_versions_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boq_items" (
    "id" TEXT NOT NULL,
    "versionId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "phase" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "unit" TEXT NOT NULL,
    "quantity" DOUBLE PRECISION NOT NULL,
    "isLumpSum" BOOLEAN NOT NULL DEFAULT false,
    "labourRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "otherRate" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "lumpSumMaterial" INTEGER NOT NULL DEFAULT 0,
    "lumpSumLabour" INTEGER NOT NULL DEFAULT 0,
    "lumpSumOther" INTEGER NOT NULL DEFAULT 0,
    "adjustment" INTEGER NOT NULL DEFAULT 0,
    "taskId" TEXT,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "boq_items_pkey" PRIMARY KEY ("id")
);

-- CreateTable
CREATE TABLE "boq_rate_lines" (
    "id" TEXT NOT NULL,
    "itemId" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "consumptionPerUnit" DOUBLE PRECISION NOT NULL,
    "wastagePercent" DOUBLE PRECISION NOT NULL DEFAULT 0,
    "rate" DOUBLE PRECISION NOT NULL,

    CONSTRAINT "boq_rate_lines_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "boq_versions_projectId_status_idx" ON "boq_versions"("projectId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "boq_versions_projectId_versionNumber_key" ON "boq_versions"("projectId", "versionNumber");

-- CreateIndex
CREATE INDEX "boq_items_taskId_idx" ON "boq_items"("taskId");

-- CreateIndex
CREATE UNIQUE INDEX "boq_items_versionId_code_key" ON "boq_items"("versionId", "code");

-- CreateIndex
CREATE INDEX "boq_rate_lines_itemId_idx" ON "boq_rate_lines"("itemId");

-- AddForeignKey
ALTER TABLE "boq_versions" ADD CONSTRAINT "boq_versions_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_versions" ADD CONSTRAINT "boq_versions_createdById_fkey" FOREIGN KEY ("createdById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_versions" ADD CONSTRAINT "boq_versions_submittedById_fkey" FOREIGN KEY ("submittedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_versions" ADD CONSTRAINT "boq_versions_decidedById_fkey" FOREIGN KEY ("decidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_items" ADD CONSTRAINT "boq_items_versionId_fkey" FOREIGN KEY ("versionId") REFERENCES "boq_versions"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_items" ADD CONSTRAINT "boq_items_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "tasks"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_rate_lines" ADD CONSTRAINT "boq_rate_lines_itemId_fkey" FOREIGN KEY ("itemId") REFERENCES "boq_items"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "boq_rate_lines" ADD CONSTRAINT "boq_rate_lines_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
