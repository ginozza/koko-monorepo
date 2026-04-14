package repository

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"strings"

	_ "github.com/jackc/pgx/v5/stdlib"

	"bajonivel/api/internal/domain"
)

func NewMemoryStoreWithPersistence(databaseURL string) *MemoryStore {
	store := NewMemoryStore()
	if err := store.enablePersistence(databaseURL); err != nil {
		log.Printf("persistence disabled: %v", err)
	}
	return store
}

func (s *MemoryStore) enablePersistence(databaseURL string) error {
	databaseURL = strings.TrimSpace(databaseURL)
	if databaseURL == "" {
		return nil
	}

	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		return err
	}

	if err := db.Ping(); err != nil {
		_ = db.Close()
		return err
	}

	if err := ensurePersistenceSchema(db); err != nil {
		_ = db.Close()
		return err
	}

	s.db = db
	return s.hydrateOrSeedPersistence()
}

func ensurePersistenceSchema(db *sql.DB) error {
	_, err := db.Exec(`
CREATE TABLE IF NOT EXISTS community_posts (
	id TEXT PRIMARY KEY,
	author_id TEXT NOT NULL,
	author_name TEXT NOT NULL,
	category TEXT NOT NULL,
	title TEXT NOT NULL,
	body TEXT NOT NULL,
	hidden BOOLEAN NOT NULL DEFAULT FALSE,
	created_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS community_replies (
	id TEXT PRIMARY KEY,
	post_id TEXT NOT NULL,
	author_id TEXT NOT NULL,
	author_name TEXT NOT NULL,
	author_avatar_preset INT NOT NULL,
	body TEXT NOT NULL,
	verified_by_monitor BOOLEAN NOT NULL DEFAULT FALSE,
	verified_by TEXT,
	verified_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_community_replies_post_id_created_at
ON community_replies(post_id, created_at);

CREATE TABLE IF NOT EXISTS community_reports (
	id TEXT PRIMARY KEY,
	post_id TEXT NOT NULL,
	reply_id TEXT,
	reporter_id TEXT NOT NULL,
	reporter_name TEXT NOT NULL,
	reason TEXT NOT NULL,
	status TEXT NOT NULL,
	reviewed_by TEXT,
	reviewed_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_community_reports_status_created_at
ON community_reports(status, created_at DESC);

CREATE TABLE IF NOT EXISTS audit_logs (
	id TEXT PRIMARY KEY,
	actor_id TEXT NOT NULL,
	action TEXT NOT NULL,
	entity TEXT NOT NULL,
	entity_id TEXT NOT NULL,
	meta JSONB NOT NULL DEFAULT '{}'::jsonb,
	created_at TIMESTAMPTZ NOT NULL
);

ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS entity_id TEXT;
ALTER TABLE audit_logs ADD COLUMN IF NOT EXISTS meta JSONB;

DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'target_type'
	) THEN
		UPDATE audit_logs
		SET entity = target_type
		WHERE entity IS NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'target_id'
	) THEN
		UPDATE audit_logs
		SET entity_id = target_id
		WHERE entity_id IS NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'details'
	) THEN
		UPDATE audit_logs
		SET meta = jsonb_build_object('details', details)
		WHERE meta IS NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'actor_role'
	) THEN
		ALTER TABLE audit_logs ALTER COLUMN actor_role DROP NOT NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'target_type'
	) THEN
		ALTER TABLE audit_logs ALTER COLUMN target_type DROP NOT NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'target_id'
	) THEN
		ALTER TABLE audit_logs ALTER COLUMN target_id DROP NOT NULL;
	END IF;

	IF EXISTS (
		SELECT 1
		FROM information_schema.columns
		WHERE table_schema = 'public' AND table_name = 'audit_logs' AND column_name = 'details'
	) THEN
		ALTER TABLE audit_logs ALTER COLUMN details DROP NOT NULL;
	END IF;
END $$;

UPDATE audit_logs
SET meta = '{}'::jsonb
WHERE meta IS NULL;

ALTER TABLE audit_logs
ALTER COLUMN entity SET NOT NULL,
ALTER COLUMN entity_id SET NOT NULL,
ALTER COLUMN meta SET NOT NULL,
ALTER COLUMN meta SET DEFAULT '{}'::jsonb;

CREATE INDEX IF NOT EXISTS idx_audit_logs_actor_created_at
ON audit_logs(actor_id, created_at DESC);
`)
	return err
}

func (s *MemoryStore) hydrateOrSeedPersistence() error {
	if s.db == nil {
		return errors.New("persistence not configured")
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	var postCount int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM community_posts`).Scan(&postCount); err != nil {
		return err
	}

	if postCount == 0 {
		return s.persistCommunitySnapshotLocked()
	}

	posts := make(map[string]domain.CommunityPost)
	replies := make(map[string][]domain.CommunityReply)
	reports := make([]domain.CommunityReport, 0)
	audits := make([]domain.AuditLog, 0)

	postRows, err := s.db.Query(`
SELECT id, author_id, author_name, category, title, body, hidden, created_at
FROM community_posts
`)
	if err != nil {
		return err
	}
	defer postRows.Close()

	for postRows.Next() {
		var item domain.CommunityPost
		if err := postRows.Scan(&item.ID, &item.AuthorID, &item.Author, &item.Category, &item.Title, &item.Body, &item.Hidden, &item.CreatedAt); err != nil {
			return err
		}
		posts[item.ID] = item
	}
	if err := postRows.Err(); err != nil {
		return err
	}

	replyRows, err := s.db.Query(`
SELECT id, post_id, author_id, author_name, author_avatar_preset, body, verified_by_monitor, COALESCE(verified_by, ''), verified_at, created_at
FROM community_replies
ORDER BY created_at ASC
`)
	if err != nil {
		return err
	}
	defer replyRows.Close()

	for replyRows.Next() {
		var item domain.CommunityReply
		var verifiedAt sql.NullTime
		if err := replyRows.Scan(
			&item.ID,
			&item.PostID,
			&item.AuthorID,
			&item.Author,
			&item.AuthorAvatarPreset,
			&item.Body,
			&item.VerifiedByMonitor,
			&item.VerifiedBy,
			&verifiedAt,
			&item.CreatedAt,
		); err != nil {
			return err
		}
		if verifiedAt.Valid {
			item.VerifiedAt = &verifiedAt.Time
		}
		replies[item.PostID] = append(replies[item.PostID], item)
	}
	if err := replyRows.Err(); err != nil {
		return err
	}

	reportRows, err := s.db.Query(`
SELECT id, post_id, COALESCE(reply_id, ''), reporter_id, reporter_name, reason, status, COALESCE(reviewed_by, ''), reviewed_at, created_at
FROM community_reports
ORDER BY created_at DESC
`)
	if err != nil {
		return err
	}
	defer reportRows.Close()

	for reportRows.Next() {
		var item domain.CommunityReport
		var reviewedAt sql.NullTime
		if err := reportRows.Scan(
			&item.ID,
			&item.PostID,
			&item.ReplyID,
			&item.ReporterID,
			&item.Reporter,
			&item.Reason,
			&item.Status,
			&item.ReviewedBy,
			&reviewedAt,
			&item.CreatedAt,
		); err != nil {
			return err
		}
		if reviewedAt.Valid {
			item.ReviewedAt = &reviewedAt.Time
		}
		reports = append(reports, item)
	}
	if err := reportRows.Err(); err != nil {
		return err
	}

	auditRows, err := s.db.Query(`
SELECT id, actor_id, action, entity, entity_id, meta, created_at
FROM audit_logs
ORDER BY created_at DESC
`)
	if err != nil {
		return err
	}
	defer auditRows.Close()

	for auditRows.Next() {
		var item domain.AuditLog
		var rawMeta []byte
		if err := auditRows.Scan(&item.ID, &item.ActorID, &item.Action, &item.Entity, &item.EntityID, &rawMeta, &item.CreatedAt); err != nil {
			return err
		}
		item.Meta = map[string]string{}
		if len(rawMeta) > 0 {
			if err := json.Unmarshal(rawMeta, &item.Meta); err != nil {
				item.Meta = map[string]string{}
			}
		}
		audits = append(audits, item)
	}
	if err := auditRows.Err(); err != nil {
		return err
	}

	s.posts = posts
	s.replies = replies
	s.reports = reports
	s.auditLogs = audits

	return nil
}

func (s *MemoryStore) persistCommunitySnapshotLocked() error {
	for _, post := range s.posts {
		if err := persistPostWithDB(s.db, post); err != nil {
			return err
		}
	}

	for _, items := range s.replies {
		for _, reply := range items {
			if err := persistReplyWithDB(s.db, reply); err != nil {
				return err
			}
		}
	}

	for _, report := range s.reports {
		if err := persistReportWithDB(s.db, report); err != nil {
			return err
		}
	}

	for idx := len(s.auditLogs) - 1; idx >= 0; idx-- {
		if err := persistAuditWithDB(s.db, s.auditLogs[idx]); err != nil {
			return err
		}
	}

	return nil
}

func (s *MemoryStore) persistPost(post domain.CommunityPost) error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistPostWithDB(db, post)
}

func (s *MemoryStore) persistReply(reply domain.CommunityReply) error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistReplyWithDB(db, reply)
}

func (s *MemoryStore) persistReport(report domain.CommunityReport) error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistReportWithDB(db, report)
}

func (s *MemoryStore) persistAuditLog(item domain.AuditLog) error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistAuditWithDB(db, item)
}

func persistPostWithDB(db *sql.DB, post domain.CommunityPost) error {
	_, err := db.Exec(`
INSERT INTO community_posts (id, author_id, author_name, category, title, body, hidden, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
ON CONFLICT (id) DO UPDATE SET
	author_id = EXCLUDED.author_id,
	author_name = EXCLUDED.author_name,
	category = EXCLUDED.category,
	title = EXCLUDED.title,
	body = EXCLUDED.body,
	hidden = EXCLUDED.hidden,
	created_at = EXCLUDED.created_at
`, post.ID, post.AuthorID, post.Author, post.Category, post.Title, post.Body, post.Hidden, post.CreatedAt)
	return err
}

func persistReplyWithDB(db *sql.DB, reply domain.CommunityReply) error {
	var verifiedAt interface{}
	if reply.VerifiedAt != nil {
		verifiedAt = *reply.VerifiedAt
	}

	_, err := db.Exec(`
INSERT INTO community_replies (id, post_id, author_id, author_name, author_avatar_preset, body, verified_by_monitor, verified_by, verified_at, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, NULLIF($8, ''), $9, $10)
ON CONFLICT (id) DO UPDATE SET
	post_id = EXCLUDED.post_id,
	author_id = EXCLUDED.author_id,
	author_name = EXCLUDED.author_name,
	author_avatar_preset = EXCLUDED.author_avatar_preset,
	body = EXCLUDED.body,
	verified_by_monitor = EXCLUDED.verified_by_monitor,
	verified_by = EXCLUDED.verified_by,
	verified_at = EXCLUDED.verified_at,
	created_at = EXCLUDED.created_at
`, reply.ID, reply.PostID, reply.AuthorID, reply.Author, reply.AuthorAvatarPreset, reply.Body, reply.VerifiedByMonitor, reply.VerifiedBy, verifiedAt, reply.CreatedAt)
	return err
}

func persistReportWithDB(db *sql.DB, report domain.CommunityReport) error {
	var replyID interface{}
	if strings.TrimSpace(report.ReplyID) != "" {
		replyID = report.ReplyID
	}
	var reviewedAt interface{}
	if report.ReviewedAt != nil {
		reviewedAt = *report.ReviewedAt
	}

	_, err := db.Exec(`
INSERT INTO community_reports (id, post_id, reply_id, reporter_id, reporter_name, reason, status, reviewed_by, reviewed_at, created_at)
VALUES ($1, $2, $3, $4, $5, $6, $7, NULLIF($8, ''), $9, $10)
ON CONFLICT (id) DO UPDATE SET
	post_id = EXCLUDED.post_id,
	reply_id = EXCLUDED.reply_id,
	reporter_id = EXCLUDED.reporter_id,
	reporter_name = EXCLUDED.reporter_name,
	reason = EXCLUDED.reason,
	status = EXCLUDED.status,
	reviewed_by = EXCLUDED.reviewed_by,
	reviewed_at = EXCLUDED.reviewed_at,
	created_at = EXCLUDED.created_at
`, report.ID, report.PostID, replyID, report.ReporterID, report.Reporter, report.Reason, report.Status, report.ReviewedBy, reviewedAt, report.CreatedAt)
	return err
}

func persistAuditWithDB(db *sql.DB, item domain.AuditLog) error {
	meta := item.Meta
	if meta == nil {
		meta = map[string]string{}
	}

	metaJSON, err := json.Marshal(meta)
	if err != nil {
		metaJSON = []byte("{}")
	}

	_, err = db.Exec(`
INSERT INTO audit_logs (id, actor_id, action, entity, entity_id, meta, created_at)
VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)
ON CONFLICT (id) DO UPDATE SET
	actor_id = EXCLUDED.actor_id,
	action = EXCLUDED.action,
	entity = EXCLUDED.entity,
	entity_id = EXCLUDED.entity_id,
	meta = EXCLUDED.meta,
	created_at = EXCLUDED.created_at
`, item.ID, item.ActorID, item.Action, item.Entity, item.EntityID, string(metaJSON), item.CreatedAt)
	return err
}

func logPersistenceError(operation string, err error) {
	if err == nil {
		return
	}
	log.Printf("persistence %s error: %v", operation, err)
}
