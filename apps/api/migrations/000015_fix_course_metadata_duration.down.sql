-- Revert estimated_duration_hours back to INT (truncates decimal values).
ALTER TABLE course_metadata ALTER COLUMN estimated_duration_hours TYPE INT USING estimated_duration_hours::int;
