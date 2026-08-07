CREATE TABLE IF NOT EXISTS course_metadata (
    course_id TEXT PRIMARY KEY REFERENCES guided_courses(id),
    what_you_will_learn JSONB NOT NULL DEFAULT '[]'::jsonb,
    skills JSONB NOT NULL DEFAULT '[]'::jsonb,
    estimated_duration_hours DOUBLE PRECISION NOT NULL DEFAULT 0,
    level TEXT NOT NULL DEFAULT 'intermediate',
    rating_average DOUBLE PRECISION NOT NULL DEFAULT 0,
    rating_count INT NOT NULL DEFAULT 0,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS course_reviews (
    id TEXT PRIMARY KEY,
    course_id TEXT NOT NULL REFERENCES guided_courses(id),
    user_id TEXT NOT NULL REFERENCES users(id),
    user_name TEXT NOT NULL,
    rating DOUBLE PRECISION NOT NULL,
    comment TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_reviews_course ON course_reviews(course_id);

CREATE TABLE IF NOT EXISTS course_progress (
    user_id TEXT NOT NULL REFERENCES users(id),
    course_id TEXT NOT NULL REFERENCES guided_courses(id),
    class_index INT NOT NULL DEFAULT 0,
    page_index INT NOT NULL DEFAULT 0,
    view_mode TEXT NOT NULL DEFAULT 'read',
    activity_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
    completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS user_progress (
    user_id TEXT PRIMARY KEY REFERENCES users(id),
    completed_lessons JSONB NOT NULL DEFAULT '{}'::jsonb,
    completed_content JSONB NOT NULL DEFAULT '{}'::jsonb,
    last_completion_date TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS community_reports (
    id TEXT PRIMARY KEY,
    post_id TEXT NOT NULL REFERENCES community_posts(id),
    reply_id TEXT,
    reporter_id TEXT NOT NULL REFERENCES users(id),
    reporter_name TEXT NOT NULL,
    reason TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    reviewed_by TEXT,
    reviewed_at TIMESTAMPTZ,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_community_reports_status ON community_reports(status);
