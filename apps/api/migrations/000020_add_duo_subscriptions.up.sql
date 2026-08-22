ALTER TABLE user_subscriptions ADD COLUMN billing_mode TEXT DEFAULT 'monthly';
ALTER TABLE user_subscriptions ADD COLUMN parent_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE user_subscriptions ADD COLUMN seats_total INTEGER DEFAULT 1;
ALTER TABLE user_subscriptions ADD COLUMN seats_used INTEGER DEFAULT 1;

ALTER TABLE transactions ADD COLUMN billing_mode TEXT DEFAULT 'monthly';

CREATE TABLE IF NOT EXISTS subscription_invites (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    payer_user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    invite_code TEXT NOT NULL UNIQUE,
    status TEXT NOT NULL DEFAULT 'pending',
    redeemed_by TEXT REFERENCES users(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
