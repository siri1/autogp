-- Add fuelLevelOnArrival and damageMarkers columns to Job table
ALTER TABLE "Job" ADD COLUMN "fuelLevelOnArrival" TEXT;
ALTER TABLE "Job" ADD COLUMN "damageMarkers" JSONB;
