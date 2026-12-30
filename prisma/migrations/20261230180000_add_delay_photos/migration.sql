-- Module 9: optional photos attached to a delay report.

-- CreateTable
CREATE TABLE "delay_photos" (
    "id" TEXT NOT NULL,
    "delayId" TEXT NOT NULL,
    "uploadedById" TEXT NOT NULL,
    "fileName" TEXT NOT NULL,
    "mimeType" TEXT NOT NULL,
    "sizeBytes" INTEGER NOT NULL,
    "storageKey" TEXT NOT NULL,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,

    CONSTRAINT "delay_photos_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "delay_photos_storageKey_key" ON "delay_photos"("storageKey");

-- CreateIndex
CREATE INDEX "delay_photos_delayId_idx" ON "delay_photos"("delayId");

-- AddForeignKey
ALTER TABLE "delay_photos" ADD CONSTRAINT "delay_photos_delayId_fkey" FOREIGN KEY ("delayId") REFERENCES "delay_reports"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- AddForeignKey
ALTER TABLE "delay_photos" ADD CONSTRAINT "delay_photos_uploadedById_fkey" FOREIGN KEY ("uploadedById") REFERENCES "users"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
