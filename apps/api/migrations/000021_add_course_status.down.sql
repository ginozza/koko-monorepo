DROP INDEX IF EXISTS idx_guided_courses_status;
ALTER TABLE guided_courses DROP COLUMN IF EXISTS status;