CREATE TABLE IF NOT EXISTS lms_lab_catalog (
    id VARCHAR(255) PRIMARY KEY,
    payload JSONB NOT NULL
);

INSERT INTO lms_lab_catalog (id, payload) VALUES ('default', '[]') ON CONFLICT (id) DO NOTHING;

CREATE TABLE IF NOT EXISTS lms_lab_unlocks (
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    challenge_id VARCHAR(255) NOT NULL,
    unlocked_at TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT NOW(),
    plan_at_unlock TEXT NOT NULL DEFAULT 'base',
    PRIMARY KEY (user_id, challenge_id)
);

CREATE INDEX IF NOT EXISTS idx_lab_unlocks_user_id ON lms_lab_unlocks(user_id);
