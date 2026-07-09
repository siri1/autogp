-- CreateEnum
CREATE TYPE "ClockingStatus" AS ENUM ('OPEN', 'CLOSED');

-- CreateEnum
CREATE TYPE "MechanicSpecialisation" AS ENUM ('GENERAL', 'ELECTRICAL', 'ENGINE', 'BODYWORK', 'TRANSMISSION', 'SUSPENSION', 'BRAKES', 'DIAGNOSTICS');

-- CreateTable MechanicProfile
CREATE TABLE "MechanicProfile" (
    "id" SERIAL NOT NULL,
    "userId" INTEGER NOT NULL,
    "specialisations" "MechanicSpecialisation"[] DEFAULT ARRAY[]::"MechanicSpecialisation"[],
    "photoUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,

    CONSTRAINT "MechanicProfile_pkey" PRIMARY KEY ("id")
);

-- AddForeignKey to MechanicProfile
ALTER TABLE "MechanicProfile" ADD CONSTRAINT "MechanicProfile_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE UNIQUE INDEX "MechanicProfile_userId_key" ON "MechanicProfile"("userId");

-- AlterTable ClockEntry (drop old columns, recreate with FKs)
ALTER TABLE "ClockEntry" DROP COLUMN "technicianName";
ALTER TABLE "ClockEntry" DROP COLUMN "jobNumber";
ALTER TABLE "ClockEntry" RENAME COLUMN "technicianId" TO "mechanicId";
ALTER TABLE "ClockEntry" DROP COLUMN "vehiclePlate";
ALTER TABLE "ClockEntry" ADD COLUMN "vehicleId" INTEGER NOT NULL;
ALTER TABLE "ClockEntry" ADD COLUMN "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP;
ALTER TABLE "ClockEntry" DROP COLUMN "status";
ALTER TABLE "ClockEntry" ADD COLUMN "status" "ClockingStatus" NOT NULL DEFAULT 'OPEN';
ALTER TABLE "ClockEntry" ADD CONSTRAINT "ClockEntry_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "ClockEntry" ADD CONSTRAINT "ClockEntry_mechanicId_fkey" FOREIGN KEY ("mechanicId") REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
ALTER TABLE "ClockEntry" ADD CONSTRAINT "ClockEntry_vehicleId_fkey" FOREIGN KEY ("vehicleId") REFERENCES "Vehicle"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- CreateIndex for unique open entry per mechanic
CREATE UNIQUE INDEX "ClockEntry_mechanicId_key" ON "ClockEntry"("mechanicId") WHERE "status" = 'OPEN';

-- CreateIndex
CREATE INDEX "ClockEntry_jobId_idx" ON "ClockEntry"("jobId");
CREATE INDEX "ClockEntry_vehicleId_idx" ON "ClockEntry"("vehicleId");

-- AlterTable TimeActivity
ALTER TABLE "TimeActivity" ADD CONSTRAINT "TimeActivity_clockEntryId_fkey" FOREIGN KEY ("clockEntryId") REFERENCES "ClockEntry"("id") ON DELETE CASCADE ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "TimeActivity_clockEntryId_idx" ON "TimeActivity"("clockEntryId");

-- AlterTable TimeCharge
ALTER TABLE "TimeCharge" ADD CONSTRAINT "TimeCharge_jobId_fkey" FOREIGN KEY ("jobId") REFERENCES "Job"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TimeCharge" ADD CONSTRAINT "TimeCharge_clockEntryId_fkey" FOREIGN KEY ("clockEntryId") REFERENCES "ClockEntry"("id") ON DELETE SET NULL ON UPDATE CASCADE;

-- CreateIndex
CREATE INDEX "TimeCharge_jobId_idx" ON "TimeCharge"("jobId");
CREATE INDEX "TimeCharge_clockEntryId_idx" ON "TimeCharge"("clockEntryId");

-- AlterTable Vehicle
-- Add back-reference for clocking entries (no column needed, relationship is via FK)

-- AlterTable Job
-- Add back-reference for clocking entries and time charges (no columns needed, relationships via FKs)
