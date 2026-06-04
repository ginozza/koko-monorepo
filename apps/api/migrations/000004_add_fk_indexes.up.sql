-- Add indexes on all foreign key columns to improve JOIN performance.
-- Postgres does not auto-index FK columns, so queries that join on these
-- columns will perform sequential scans without these indexes.

CREATE INDEX IF NOT EXISTS idx_guided_courses_learning_path ON guided_courses(learning_path_id);
CREATE INDEX IF NOT EXISTS idx_modules_learning_path ON modules(learning_path_id);
CREATE INDEX IF NOT EXISTS idx_modules_guided_course ON modules(guided_course_id);
CREATE INDEX IF NOT EXISTS idx_lessons_module ON lessons(module_id);
CREATE INDEX IF NOT EXISTS idx_content_items_lesson ON content_items(lesson_id);
CREATE INDEX IF NOT EXISTS idx_course_enrollments_course ON course_enrollments(course_id);
CREATE INDEX IF NOT EXISTS idx_mentoring_sessions_monitor ON mentoring_sessions(monitor_id);
CREATE INDEX IF NOT EXISTS idx_mentoring_bookings_session ON mentoring_bookings(session_id);
CREATE INDEX IF NOT EXISTS idx_community_posts_author ON community_posts(author_id);
CREATE INDEX IF NOT EXISTS idx_community_replies_post ON community_replies(post_id);
CREATE INDEX IF NOT EXISTS idx_community_replies_author ON community_replies(author_id);
CREATE INDEX IF NOT EXISTS idx_content_proposals_author ON content_proposals(author_id);

-- Index on audit_logs.created_at for time-based queries and cleanup
CREATE INDEX IF NOT EXISTS idx_audit_logs_created_at ON audit_logs(created_at DESC);

-- Composite index on audit_logs for the CountAuditActions query
CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_action ON audit_logs(actor_id, action, created_at DESC);
