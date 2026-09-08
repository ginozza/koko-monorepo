-- Intentionally irreversible: restoring account cascades would destroy financial evidence.
-- Roll back application code only after reviewing compatibility with the billing migration.
DO $$ BEGIN RAISE EXCEPTION 'Billing integrity migration requires a reviewed manual rollback'; END $$;
