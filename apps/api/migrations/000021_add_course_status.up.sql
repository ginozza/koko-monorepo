ALTER TABLE guided_courses ADD COLUMN status TEXT NOT NULL DEFAULT 'published';
CREATE INDEX IF NOT EXISTS idx_guided_courses_status ON guided_courses(status);