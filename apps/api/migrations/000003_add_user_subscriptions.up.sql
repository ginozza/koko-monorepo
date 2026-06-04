CREATE TABLE IF NOT EXISTS user_subscriptions (
    user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
    plan TEXT NOT NULL DEFAULT 'base',
    plan_expires_at TIMESTAMPTZ,
    trial_sandbox_completed BOOLEAN NOT NULL DEFAULT FALSE,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO user_subscriptions (user_id, plan, plan_expires_at, trial_sandbox_completed, updated_at)
SELECT id, CASE WHEN plan = 'guided' THEN 'pro' ELSE plan END, plan_expires_at, trial_sandbox_completed, NOW()
FROM users
WHERE role = 'user' AND plan IS NOT NULL AND plan != '';
