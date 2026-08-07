-- Change estimated_duration_hours from INT to DOUBLE PRECISION to support decimal values (e.g. 2.8h, 3.5h).
ALTER TABLE course_metadata ALTER COLUMN estimated_duration_hours TYPE DOUBLE PRECISION USING estimated_duration_hours::double precision;
