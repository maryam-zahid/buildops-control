-- Module 5: budget change requests after the BOQ is locked, and the
-- per-project limit above which the Client must also approve.

-- CreateEnum
CREATE TYPE "BudgetChangeStatus" AS ENUM ('PENDING_PM', 'PENDING_CLIENT', 'APPROVED', 'REJECTED');

-- AlterTable
ALTER TABLE "projects" ADD COLUMN "budgetChangeLimitPercent" INTEGER NOT NULL DEFAULT 10;

-- CreateTable
CREATE TABLE "budget_change_requests" (
    "id" TEXT NOT NULL,
    "projectId" TEXT NOT NULL,
    "code" TEXT NOT NULL,
    "itemCode" TEXT NOT NULL,
    "itemDescription" TEXT NOT NULL,
    "amount" INTEGER NOT NULL,
    "reason" TEXT NOT NULL,
    "status" "BudgetChangeStatus" NOT NULL DEFAULT 'PENDING_PM',
    "requestedById" TEXT NOT NULL,
    "pmDecidedById" TEXT,
    "pmDecidedAt" TIMESTAMP(3),
    "pmNote" TEXT,
    "clientDecidedById" TEXT,
    "clientDecidedAt" TIMESTAMP(3),
    "clientNote" TEXT,
    "totalBefore" INTEGER,
    "totalAfter" INTEGER,
    "resultVersionId" TEXT,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "budget_change_requests_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "budget_change_requests_resultVersionId_key" ON "budget_change_requests"("resultVersionId");

-- CreateIndex
CREATE INDEX "budget_change_requests_projectId_status_idx" ON "budget_change_requests"("projectId", "status");

-- CreateIndex
CREATE UNIQUE INDEX "budget_change_requests_projectId_code_key" ON "budget_change_requests"("projectId", "code");

-- AddForeignKey
ALTER TABLE "budget_change_requests" ADD CONSTRAINT "budget_change_requests_projectId_fkey" FOREIGN KEY ("projectId") REFERENCES "projects"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_change_requests" ADD CONSTRAINT "budget_change_requests_requestedById_fkey" FOREIGN KEY ("requestedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_change_requests" ADD CONSTRAINT "budget_change_requests_pmDecidedById_fkey" FOREIGN KEY ("pmDecidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_change_requests" ADD CONSTRAINT "budget_change_requests_clientDecidedById_fkey" FOREIGN KEY ("clientDecidedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "budget_change_requests" ADD CONSTRAINT "budget_change_requests_resultVersionId_fkey" FOREIGN KEY ("resultVersionId") REFERENCES "boq_versions"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
