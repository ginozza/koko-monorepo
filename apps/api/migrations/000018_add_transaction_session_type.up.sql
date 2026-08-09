ALTER TABLE transactions ADD COLUMN IF NOT EXISTS session_id TEXT;
ALTER TABLE transactions ADD COLUMN IF NOT EXISTS payment_type TEXT DEFAULT 'plan';
