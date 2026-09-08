ALTER TABLE transactions ADD COLUMN amount_in_cents bigint;
UPDATE transactions SET amount_in_cents=amount_cop;
ALTER TABLE transactions ALTER COLUMN amount_in_cents SET NOT NULL;
ALTER TABLE transactions ADD CONSTRAINT transactions_positive_amount CHECK(amount_in_cents>0);
UPDATE transactions SET amount_cop=amount_in_cents/100;
ALTER TABLE transactions ADD COLUMN currency text NOT NULL DEFAULT 'COP';
ALTER TABLE transactions ADD COLUMN period_months integer NOT NULL DEFAULT 1 CHECK(period_months IN (1,6));
ALTER TABLE transactions ADD COLUMN checkout_key text;
ALTER TABLE transactions ADD COLUMN applied_at timestamptz;
ALTER TABLE transactions ADD COLUMN fulfillment_status text NOT NULL DEFAULT 'pending';
UPDATE transactions SET applied_at=updated_at,fulfillment_status='applied' WHERE upper(status)='APPROVED';
UPDATE transactions SET status=upper(status), created_at=CASE WHEN created_at<'2000-01-01' THEN updated_at ELSE created_at END;
CREATE UNIQUE INDEX transactions_checkout_once ON transactions(user_id,checkout_key) WHERE checkout_key IS NOT NULL;
CREATE UNIQUE INDEX transactions_provider_once ON transactions(wompi_transaction_id) WHERE wompi_transaction_id IS NOT NULL;
ALTER TABLE transactions DROP CONSTRAINT transactions_user_id_fkey;
ALTER TABLE transactions ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE transactions ADD CONSTRAINT transactions_user_id_fkey FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE payment_events DROP CONSTRAINT payment_events_user_id_fkey;
ALTER TABLE payment_events ALTER COLUMN user_id DROP NOT NULL;
ALTER TABLE payment_events ADD CONSTRAINT payment_events_user_id_fkey FOREIGN KEY(user_id) REFERENCES users(id) ON DELETE SET NULL;
ALTER TABLE user_subscriptions ADD COLUMN cancel_at_period_end boolean NOT NULL DEFAULT false;
ALTER TABLE user_subscriptions ADD COLUMN renewal_reminder_for timestamptz;
ALTER TABLE user_subscriptions ADD COLUMN auto_renew boolean NOT NULL DEFAULT false;
ALTER TABLE user_subscriptions ADD COLUMN renewal_amount_in_cents bigint;
ALTER TABLE user_subscriptions ADD COLUMN renewal_source_type text;
ALTER TABLE user_subscriptions ADD COLUMN renewal_consent_at timestamptz;
CREATE TABLE billing_consents (
 id uuid PRIMARY KEY,
 user_id text REFERENCES users(id) ON DELETE SET NULL,
 source_id text NOT NULL,
 source_type text NOT NULL,
 amount_in_cents bigint NOT NULL,
 billing_mode text NOT NULL,
 period_months int NOT NULL,
 version text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE billing_renewals (
 user_id text REFERENCES users(id) ON DELETE SET NULL,
 period_end timestamptz NOT NULL,
 reference text PRIMARY KEY REFERENCES transactions(reference),
 dispatch_state text NOT NULL DEFAULT 'ready',
 created_at timestamptz NOT NULL DEFAULT now(),
 UNIQUE(user_id,period_end)
);
ALTER TABLE users ADD COLUMN trial_started_at timestamptz;
ALTER TABLE users ADD COLUMN trial_expires_at timestamptz;
UPDATE users u SET trial_started_at=LEAST(u.created_at,now()),trial_expires_at=COALESCE(s.plan_expires_at,LEAST(u.created_at,now())+interval '30 days') FROM user_subscriptions s WHERE s.user_id=u.id AND s.plan='free_trial';
UPDATE user_subscriptions s SET plan_expires_at=u.trial_expires_at FROM users u WHERE u.id=s.user_id AND s.plan='free_trial' AND s.plan_expires_at IS NULL;
CREATE UNIQUE INDEX subscription_invites_one_pending ON subscription_invites(payer_user_id) WHERE status='pending';
CREATE TABLE billing_events (
 provider_id text PRIMARY KEY,
 reference text NOT NULL,
 status text NOT NULL,
 verified_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE mentoring_payment_holds (
 reference text PRIMARY KEY REFERENCES transactions(reference),
 session_id text NOT NULL REFERENCES mentoring_sessions(id),
 user_id text REFERENCES users(id) ON DELETE SET NULL,
 expires_at timestamptz NOT NULL
);
-- Financial evidence survives account deletion. Existing payment records are not rewritten as approvals.
