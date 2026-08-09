ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS wompi_subscription_id;
ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS payment_source_id;
ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS subscription_status;

DROP TABLE IF EXISTS transactions;
