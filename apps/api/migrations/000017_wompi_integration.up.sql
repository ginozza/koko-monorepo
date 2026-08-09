CREATE TABLE IF NOT EXISTS transactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    reference TEXT NOT NULL UNIQUE,
    wompi_transaction_id TEXT,
    amount_cop INTEGER NOT NULL,
    plan TEXT NOT NULL,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE user_subscriptions ADD COLUMN wompi_subscription_id TEXT;
ALTER TABLE user_subscriptions ADD COLUMN payment_source_id TEXT;
ALTER TABLE user_subscriptions ADD COLUMN subscription_status TEXT DEFAULT 'active';
