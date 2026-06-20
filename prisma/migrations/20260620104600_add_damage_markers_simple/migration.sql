-- Add damageMarkers column to Appointment table if it doesn't already exist
ALTER TABLE "Appointment" ADD COLUMN IF NOT EXISTS "damageMarkers" JSONB;
