CREATE TABLE IF NOT EXISTS legal_documents (
    document_type TEXT NOT NULL CHECK (document_type IN ('terms', 'privacy')),
    version TEXT NOT NULL,
    title TEXT NOT NULL,
    document_url TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    effective_at TIMESTAMPTZ NOT NULL,
    requires_reacceptance BOOLEAN NOT NULL DEFAULT FALSE,
    status TEXT NOT NULL DEFAULT 'published' CHECK (status IN ('draft', 'published', 'superseded')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    PRIMARY KEY (document_type, version)
);

CREATE UNIQUE INDEX IF NOT EXISTS legal_documents_one_published_per_type
    ON legal_documents (document_type)
    WHERE status = 'published';

CREATE TABLE IF NOT EXISTS user_legal_acceptances (
    id BIGSERIAL PRIMARY KEY,
    user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    document_type TEXT NOT NULL,
    document_version TEXT NOT NULL,
    content_hash TEXT NOT NULL,
    accepted_at TIMESTAMPTZ NOT NULL,
    source TEXT NOT NULL,
    ip_hash TEXT NOT NULL DEFAULT '',
    user_agent TEXT NOT NULL DEFAULT '',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    FOREIGN KEY (document_type, document_version)
        REFERENCES legal_documents(document_type, version)
);

CREATE INDEX IF NOT EXISTS user_legal_acceptances_user_document_idx
    ON user_legal_acceptances (user_id, document_type, accepted_at DESC);

INSERT INTO legal_documents (
    document_type, version, title, document_url, content_hash, effective_at, requires_reacceptance, status
) VALUES
    ('terms', '2026-08-v1', 'Términos y Condiciones de Uso de Koko', '/terms', '386a3bb9ba171861c11f4ffe5aacb19e9fcd0927ae9d37f6400090a80fdfc5b6', '2026-08-09T00:00:00Z', FALSE, 'published'),
    ('privacy', '2026-08-v1', 'Política de Tratamiento de Datos Personales', '/privacy', 'd2bcfa5cc2ffdc0b89a9f144b574768701e316ee1dd2e62e21713d25a2e527f0', '2026-08-09T00:00:00Z', FALSE, 'published')
ON CONFLICT (document_type, version) DO NOTHING;

INSERT INTO user_legal_acceptances (
    user_id, document_type, document_version, content_hash, accepted_at, source
)
SELECT
    u.id,
    'terms',
    u.accepted_terms_version,
    d.content_hash,
    COALESCE(u.consent_timestamp, NOW()),
    'legacy_user_record'
FROM users u
JOIN legal_documents d ON d.document_type = 'terms' AND d.version = u.accepted_terms_version
WHERE NULLIF(u.accepted_terms_version, '') IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM user_legal_acceptances a
      WHERE a.user_id = u.id AND a.document_type = 'terms' AND a.document_version = u.accepted_terms_version
  );

INSERT INTO user_legal_acceptances (
    user_id, document_type, document_version, content_hash, accepted_at, source
)
SELECT
    u.id,
    'privacy',
    u.accepted_privacy_version,
    d.content_hash,
    COALESCE(u.consent_timestamp, NOW()),
    'legacy_user_record'
FROM users u
JOIN legal_documents d ON d.document_type = 'privacy' AND d.version = u.accepted_privacy_version
WHERE NULLIF(u.accepted_privacy_version, '') IS NOT NULL
  AND NOT EXISTS (
      SELECT 1 FROM user_legal_acceptances a
      WHERE a.user_id = u.id AND a.document_type = 'privacy' AND a.document_version = u.accepted_privacy_version
  );
