CREATE TABLE IF NOT EXISTS ob_badge_classes (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    description TEXT NOT NULL,
    image_url TEXT NOT NULL,
    criteria_url TEXT NOT NULL DEFAULT '',
    issuer_id TEXT NOT NULL DEFAULT '',
    issuer_name TEXT NOT NULL DEFAULT 'Koko',
    issuer_url TEXT NOT NULL DEFAULT 'https://kokoacademy.xyz',
    issuer_email TEXT NOT NULL DEFAULT 'certificaciones@kokoacademy.xyz',
    course_id TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS ob_assertions (
    id TEXT PRIMARY KEY,
    badge_class_id TEXT NOT NULL REFERENCES ob_badge_classes(id),
    user_id TEXT NOT NULL,
    issued_on TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    evidence_url TEXT NOT NULL DEFAULT '',
    revoked BOOLEAN NOT NULL DEFAULT FALSE,
    revocation_reason TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE(badge_class_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_ob_assertions_user ON ob_assertions(user_id);
CREATE INDEX IF NOT EXISTS idx_ob_assertions_badge ON ob_assertions(badge_class_id);
