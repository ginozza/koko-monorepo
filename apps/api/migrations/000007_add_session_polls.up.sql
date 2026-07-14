CREATE TABLE IF NOT EXISTS session_polls (
    poll_id TEXT PRIMARY KEY,
    session_id TEXT NOT NULL REFERENCES mentoring_sessions(id) ON DELETE CASCADE,
    monitor_id TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'open',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    resolved_at TIMESTAMPTZ
);

CREATE TABLE IF NOT EXISTS session_poll_options (
    option_id TEXT PRIMARY KEY,
    poll_id TEXT NOT NULL REFERENCES session_polls(poll_id) ON DELETE CASCADE,
    scheduled_at TIMESTAMPTZ NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS session_poll_votes (
    option_id TEXT NOT NULL REFERENCES session_poll_options(option_id) ON DELETE CASCADE,
    user_id TEXT NOT NULL,
    weight INT NOT NULL DEFAULT 1,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (option_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_poll_options_poll ON session_poll_options(poll_id);
CREATE INDEX IF NOT EXISTS idx_poll_votes_option ON session_poll_votes(option_id);
