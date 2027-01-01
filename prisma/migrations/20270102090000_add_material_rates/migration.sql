-- Module 4: material rate log.

-- CreateTable
CREATE TABLE "material_rates" (
    "id" TEXT NOT NULL,
    "materialId" TEXT NOT NULL,
    "rate" DOUBLE PRECISION NOT NULL,
    "effectiveDate" DATE NOT NULL,
    "supplierId" TEXT,
    "note" TEXT,
    "recordedById" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "material_rates_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE INDEX "material_rates_materialId_effectiveDate_idx" ON "material_rates"("materialId", "effectiveDate");

-- AddForeignKey
ALTER TABLE "material_rates" ADD CONSTRAINT "material_rates_materialId_fkey" FOREIGN KEY ("materialId") REFERENCES "materials"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_rates" ADD CONSTRAINT "material_rates_supplierId_fkey" FOREIGN KEY ("supplierId") REFERENCES "suppliers"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "material_rates" ADD CONSTRAINT "material_rates_recordedById_fkey" FOREIGN KEY ("recordedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
