ALTER TABLE mentoring_sessions ADD COLUMN IF NOT EXISTS price_per_seat integer NOT NULL DEFAULT 0;
