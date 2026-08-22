DROP TABLE IF EXISTS subscription_invites;

ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS billing_mode;
ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS parent_user_id;
ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS seats_total;
ALTER TABLE user_subscriptions DROP COLUMN IF EXISTS seats_used;

ALTER TABLE transactions DROP COLUMN IF EXISTS billing_mode;
