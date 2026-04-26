package repository

import (
	"database/sql"
	"encoding/json"
	"errors"
	"log"
	"os"
	"strings"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
	"golang.org/x/crypto/bcrypt"

	"koko/api/internal/domain"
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

	const attempts = 30
	for attempt := 1; attempt <= attempts; attempt++ {
		db, err := sql.Open("pgx", databaseURL)
		if err != nil {
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}

		if err := db.Ping(); err != nil {
			_ = db.Close()
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}

		if err := ensurePersistenceSchema(db); err != nil {
			_ = db.Close()
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}

		s.db = db
		return s.hydrateOrSeedPersistence()
	}

	return errors.New("persistence unavailable")
}

func ensurePersistenceSchema(db *sql.DB) error {
	_, err := db.Exec(`
CREATE TABLE IF NOT EXISTS users (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL,
	username TEXT NOT NULL,
	university TEXT NOT NULL DEFAULT '',
	bio TEXT NOT NULL DEFAULT '',
	links TEXT[] NOT NULL DEFAULT '{}'::text[],
	email TEXT NOT NULL,
	avatar_preset INT NOT NULL DEFAULT 0,
	password_hash TEXT NOT NULL,
	role TEXT NOT NULL,
	plan TEXT NOT NULL,
	is_active BOOLEAN NOT NULL DEFAULT TRUE,
	monitor_course_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	hours_taught DOUBLE PRECISION NOT NULL DEFAULT 0,
	global_xp INT NOT NULL DEFAULT 0,
	domain_xp JSONB NOT NULL DEFAULT '{}'::jsonb,
	level INT NOT NULL DEFAULT 1,
	streak INT NOT NULL DEFAULT 0,
	achievements TEXT[] NOT NULL DEFAULT '{}'::text[],
	unlocked_items TEXT[] NOT NULL DEFAULT '{}'::text[],
	equipped_frame TEXT NOT NULL DEFAULT '',
	equipped_badge TEXT NOT NULL DEFAULT '',
	equipped_badges TEXT[] NOT NULL DEFAULT '{}'::text[],
	equipped_icon TEXT NOT NULL DEFAULT '',
	mentoring_sessions_used INT NOT NULL DEFAULT 0,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users ADD COLUMN IF NOT EXISTS name TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS username TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS university TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS bio TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS links TEXT[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_preset INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS password_hash TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS plan TEXT DEFAULT ''; -- Admins/instructores sin plan (NULL/vacío)
ALTER TABLE users ADD COLUMN IF NOT EXISTS is_active BOOLEAN NOT NULL DEFAULT TRUE;
ALTER TABLE users ADD COLUMN IF NOT EXISTS monitor_course_ids TEXT[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS hours_taught DOUBLE PRECISION NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS global_xp INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS domain_xp JSONB NOT NULL DEFAULT '{}'::jsonb;
ALTER TABLE users ADD COLUMN IF NOT EXISTS level INT NOT NULL DEFAULT 1;
ALTER TABLE users ADD COLUMN IF NOT EXISTS streak INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS achievements TEXT[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS unlocked_items TEXT[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS equipped_frame TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS equipped_badge TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS equipped_badges TEXT[] NOT NULL DEFAULT '{}'::text[];
ALTER TABLE users ADD COLUMN IF NOT EXISTS equipped_icon TEXT NOT NULL DEFAULT '';
ALTER TABLE users ADD COLUMN IF NOT EXISTS mentoring_sessions_used INT NOT NULL DEFAULT 0;
ALTER TABLE users ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

UPDATE users
SET username = split_part(email, '@', 1)
WHERE COALESCE(username, '') = '';

UPDATE users
SET name = username
WHERE COALESCE(name, '') = '';

UPDATE users
SET plan = CASE
	WHEN role IN ('admin', 'instructor') THEN 'guided'
	ELSE 'base'
END
WHERE COALESCE(plan, '') = '';

DO $$
BEGIN
	IF EXISTS (
		SELECT 1
		FROM pg_constraint
		WHERE conrelid = 'users'::regclass
		  AND conname = 'users_role_check'
	) THEN
		ALTER TABLE users DROP CONSTRAINT users_role_check;
	END IF;

	ALTER TABLE users
	ADD CONSTRAINT users_role_check
	CHECK (role = ANY (ARRAY['admin'::text, 'instructor'::text, 'user'::text, 'student'::text]));
EXCEPTION
	WHEN duplicate_object THEN NULL;
END $$;

CREATE INDEX IF NOT EXISTS idx_users_email_lower
ON users(LOWER(email));

CREATE INDEX IF NOT EXISTS idx_users_username_lower
ON users(LOWER(username));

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

CREATE TABLE IF NOT EXISTS lms_content_catalog (
	id TEXT PRIMARY KEY,
	payload JSONB NOT NULL,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE lms_content_catalog ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE lms_content_catalog ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS lms_content_catalog_versions (
	version INT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
	actor_id TEXT NOT NULL,
	payload JSONB NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE lms_content_catalog_versions ADD COLUMN IF NOT EXISTS actor_id TEXT NOT NULL DEFAULT '';
ALTER TABLE lms_content_catalog_versions ADD COLUMN IF NOT EXISTS payload JSONB NOT NULL DEFAULT '[]'::jsonb;
ALTER TABLE lms_content_catalog_versions ADD COLUMN IF NOT EXISTS created_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_lms_content_catalog_versions_created_at
ON lms_content_catalog_versions(created_at DESC);

CREATE TABLE IF NOT EXISTS lms_content_catalog_state (
	id TEXT PRIMARY KEY,
	published_version INT NOT NULL DEFAULT 0,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE lms_content_catalog_state ADD COLUMN IF NOT EXISTS published_version INT NOT NULL DEFAULT 0;
ALTER TABLE lms_content_catalog_state ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE TABLE IF NOT EXISTS live_room_recordings (
	id TEXT PRIMARY KEY,
	room_id TEXT NOT NULL,
	egress_id TEXT NOT NULL DEFAULT '',
	started_by TEXT NOT NULL,
	storage_provider TEXT NOT NULL DEFAULT 'manual',
	asset_path TEXT NOT NULL DEFAULT '',
	playback_url TEXT NOT NULL DEFAULT '',
	status TEXT NOT NULL,
	started_at TIMESTAMPTZ NOT NULL,
	ended_at TIMESTAMPTZ,
	duration_seconds INT NOT NULL DEFAULT 0,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS room_id TEXT NOT NULL DEFAULT '';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS egress_id TEXT NOT NULL DEFAULT '';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS started_by TEXT NOT NULL DEFAULT '';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS storage_provider TEXT NOT NULL DEFAULT 'manual';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS asset_path TEXT NOT NULL DEFAULT '';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS playback_url TEXT NOT NULL DEFAULT '';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS status TEXT NOT NULL DEFAULT 'recording';
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS started_at TIMESTAMPTZ NOT NULL DEFAULT NOW();
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS ended_at TIMESTAMPTZ;
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS duration_seconds INT NOT NULL DEFAULT 0;
ALTER TABLE live_room_recordings ADD COLUMN IF NOT EXISTS updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW();

CREATE INDEX IF NOT EXISTS idx_live_room_recordings_room_started_at
ON live_room_recordings(room_id, started_at DESC);

CREATE TABLE IF NOT EXISTS course_enrollments (
	user_id TEXT NOT NULL,
	course_id TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'enrolled',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS mentoring_sessions (
	id TEXT PRIMARY KEY,
	monitor_id TEXT NOT NULL,
	monitor_name TEXT NOT NULL,
	monitor_username TEXT NOT NULL,
	course_id TEXT NOT NULL DEFAULT '',
	course_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
	title TEXT NOT NULL,
	description TEXT NOT NULL DEFAULT '',
	platform TEXT NOT NULL,
	session_url TEXT NOT NULL,
	recording_url TEXT NOT NULL DEFAULT '',
	scheduled_at TIMESTAMPTZ NOT NULL,
	duration_minutes INT NOT NULL DEFAULT 60,
	status TEXT NOT NULL DEFAULT 'upcoming',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_mentoring_sessions_course_scheduled_at
ON mentoring_sessions(course_id, scheduled_at ASC);

ALTER TABLE mentoring_sessions ADD COLUMN IF NOT EXISTS course_ids JSONB NOT NULL DEFAULT '[]'::jsonb;

CREATE TABLE IF NOT EXISTS course_metadata (
	course_id TEXT PRIMARY KEY,
	what_you_will_learn JSONB NOT NULL DEFAULT '[]'::jsonb,
	skills JSONB NOT NULL DEFAULT '[]'::jsonb,
	estimated_duration_hours INT NOT NULL DEFAULT 0,
	level TEXT NOT NULL DEFAULT 'intermediate',
	rating_average DOUBLE PRECISION NOT NULL DEFAULT 0,
	rating_count INT NOT NULL DEFAULT 0,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS course_reviews (
	id TEXT PRIMARY KEY,
	course_id TEXT NOT NULL,
	user_id TEXT NOT NULL,
	user_name TEXT NOT NULL,
	rating DOUBLE PRECISION NOT NULL,
	comment TEXT NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_course_reviews_course_created_at
ON course_reviews(course_id, created_at DESC);

CREATE TABLE IF NOT EXISTS user_progress (
	user_id TEXT PRIMARY KEY,
	completed_lessons JSONB NOT NULL DEFAULT '{}'::jsonb,
	completed_content JSONB NOT NULL DEFAULT '{}'::jsonb,
	last_completion_date TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS course_progress (
	user_id TEXT NOT NULL,
	course_id TEXT NOT NULL,
	class_index INT NOT NULL DEFAULT 0,
	page_index INT NOT NULL DEFAULT 0,
	view_mode TEXT NOT NULL DEFAULT 'page',
	activity_scores JSONB NOT NULL DEFAULT '{}'::jsonb,
	completed BOOLEAN NOT NULL DEFAULT FALSE,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	PRIMARY KEY (user_id, course_id)
);

CREATE INDEX IF NOT EXISTS idx_course_progress_user_updated_at
ON course_progress(user_id, updated_at DESC);
`)
	return err
}

func (s *MemoryStore) hydrateOrSeedPersistence() error {
	if s.db == nil {
		return errors.New("persistence not configured")
	}

	s.mu.Lock()
	defer s.mu.Unlock()

	var userCount int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM users`).Scan(&userCount); err != nil {
		return err
	}

	if err := s.loadContentCatalogLocked(); err != nil {
		return err
	}
	if err := s.loadContentCatalogStateLocked(); err != nil {
		return err
	}
	if err := s.loadContentCatalogVersionsLocked(); err != nil {
		return err
	}
	if err := s.loadCourseEnrollmentsLocked(); err != nil {
		return err
	}
	if err := s.loadMentoringSessionsLocked(); err != nil {
		return err
	}
	if err := s.loadCourseMetadataLocked(); err != nil {
		return err
	}
	if err := s.loadCourseReviewsLocked(); err != nil {
		return err
	}
	if err := s.loadUserProgressLocked(); err != nil {
		return err
	}
	if err := s.loadCourseProgressLocked(); err != nil {
		return err
	}

	if userCount == 0 {
		if err := s.persistUsersSnapshotLocked(); err != nil {
			return err
		}
	} else {
		users := make(map[string]domain.User)
		usersByEmail := make(map[string]string)
		usersByUsername := make(map[string]string)
		progress := make(map[string]domain.Progress)

		userRows, err := s.db.Query(`
SELECT
	id,
	name,
	username,
	university,
	bio,
	COALESCE(array_to_json(links), '[]'::json),
	email,
	avatar_preset,
	password_hash,
	role,
	plan,
	is_active,
	COALESCE(array_to_json(monitor_course_ids), '[]'::json),
	hours_taught,
	global_xp,
	COALESCE(domain_xp, '{}'::jsonb),
	level,
	streak,
	COALESCE(array_to_json(achievements), '[]'::json),
	COALESCE(array_to_json(unlocked_items), '[]'::json),
	COALESCE(equipped_frame, ''),
	COALESCE(equipped_badge, ''),
	COALESCE(array_to_json(equipped_badges), '[]'::json),
	COALESCE(equipped_icon, ''),
	mentoring_sessions_used
FROM users
`)
		if err != nil {
			return err
		}
		defer userRows.Close()

		for userRows.Next() {
			var item domain.User
			var roleRaw string
			var planRaw string
			var rawLinks []byte
			var rawMonitorCourseIDs []byte
			var rawDomainXP []byte
			var rawAchievements []byte
			var rawUnlockedItems []byte
			var rawEquippedBadges []byte
			if err := userRows.Scan(
				&item.ID,
				&item.Name,
				&item.Username,
				&item.University,
				&item.Bio,
				&rawLinks,
				&item.Email,
				&item.AvatarPreset,
				&item.Password,
				&roleRaw,
				&planRaw,
				&item.IsActive,
				&rawMonitorCourseIDs,
				&item.HoursTaught,
				&item.GlobalXP,
				&rawDomainXP,
				&item.Level,
				&item.Streak,
				&rawAchievements,
				&rawUnlockedItems,
				&item.EquippedFrame,
				&item.EquippedBadge,
				&rawEquippedBadges,
				&item.EquippedIcon,
				&item.MentoringSessionsUsed,
			); err != nil {
				return err
			}

			item.Role = domain.Role(strings.TrimSpace(roleRaw))
			if strings.EqualFold(strings.TrimSpace(roleRaw), "student") {
				item.Role = domain.RoleUser
			}
			item.Plan = domain.Plan(strings.TrimSpace(planRaw))
			item.Links = decodeJSONStringArray(rawLinks)
			item.MonitorCourseIDs = decodeJSONStringArray(rawMonitorCourseIDs)
			item.Achievements = decodeJSONStringArray(rawAchievements)
			item.UnlockedItems = decodeJSONStringArray(rawUnlockedItems)
			item.EquippedBadges = decodeJSONStringArray(rawEquippedBadges)
			item.DomainXP = map[string]int{}
			if len(rawDomainXP) > 0 {
				if err := json.Unmarshal(rawDomainXP, &item.DomainXP); err != nil {
					item.DomainXP = map[string]int{}
				}
			}

			users[item.ID] = item
			emailKey := strings.ToLower(strings.TrimSpace(item.Email))
			if emailKey != "" {
				usersByEmail[emailKey] = item.ID
			}
			usernameKey := normalizeUsernameKey(item.Username)
			if usernameKey != "" {
				usersByUsername[usernameKey] = item.ID
			}
			progress[item.ID] = domain.Progress{
				UserID:             item.ID,
				CompletedLessons:   map[string]bool{},
				CompletedContent:   map[string]int{},
				LastCompletionDate: "",
			}
		}
		if err := userRows.Err(); err != nil {
			return err
		}

		s.users = users
		s.usersByEmail = usersByEmail
		s.usersByUsername = usersByUsername
		s.progress = progress

		if err := s.ensureBootstrapUsersWithCredentialsLocked(); err != nil {
			return err
		}
	}

	var postCount int
	if err := s.db.QueryRow(`SELECT COUNT(*) FROM community_posts`).Scan(&postCount); err != nil {
		return err
	}

	if postCount == 0 {
		if err := s.persistCommunitySnapshotLocked(); err != nil {
			return err
		}
	} else {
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
	}

	return nil
}

func (s *MemoryStore) loadContentCatalogLocked() error {
	if s.db == nil {
		return nil
	}

	var payload string
	if err := s.db.QueryRow(`SELECT payload::text FROM lms_content_catalog WHERE id = 'default'`).Scan(&payload); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			s.contentCatalog = nil
			return nil
		}
		return err
	}

	s.contentCatalog = []byte(payload)
	return nil
}

func (s *MemoryStore) loadContentCatalogVersionsLocked() error {
	if s.db == nil {
		return nil
	}

	rows, err := s.db.Query(`
SELECT version, actor_id, payload::text, created_at
FROM lms_content_catalog_versions
ORDER BY version DESC
LIMIT 200
`)
	if err != nil {
		return err
	}
	defer rows.Close()

	items := []domain.ContentCatalogVersion{}
	maxVersion := 0
	for rows.Next() {
		var item domain.ContentCatalogVersion
		var payloadText string
		if err := rows.Scan(&item.Version, &item.ActorID, &payloadText, &item.CreatedAt); err != nil {
			return err
		}
		item.Payload = []byte(payloadText)
		if item.Version > maxVersion {
			maxVersion = item.Version
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return err
	}

	s.contentCatalogVersions = items
	if maxVersion > 0 {
		s.nextContentCatalogVersion = maxVersion + 1
	}

	return nil
}

func (s *MemoryStore) loadContentCatalogStateLocked() error {
	if s.db == nil {
		return nil
	}

	var publishedVersion int
	if err := s.db.QueryRow(`SELECT published_version FROM lms_content_catalog_state WHERE id = 'default'`).Scan(&publishedVersion); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			s.publishedContentCatalogVersion = 0
			return nil
		}
		return err
	}

	s.publishedContentCatalogVersion = publishedVersion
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

func (s *MemoryStore) persistUsersSnapshotLocked() error {
	for _, user := range s.users {
		if err := persistUserWithDB(s.db, user); err != nil {
			return err
		}
	}
	return nil
}

func (s *MemoryStore) ensureBootstrapUsersWithCredentialsLocked() error {
	adminEmail, adminPassword := seedCredential("SEED_ADMIN_EMAIL", "SEED_ADMIN_PASSWORD", "u-admin@seed.local")
	baseEmail, basePassword := seedCredential("SEED_BASE_EMAIL", "SEED_BASE_PASSWORD", "u-base@seed.local")
	adminEmailConfigured := strings.TrimSpace(os.Getenv("SEED_ADMIN_EMAIL")) != ""

	bootstrap := []domain.User{
		{ID: "u-admin", Name: "Juan Simancas", Username: "juansadmin", Email: adminEmail, Password: adminPassword, Role: domain.RoleAdmin, Plan: domain.PlanGuided, IsActive: true, AvatarPreset: 4, University: "Universidad de los Andes", Bio: "Administrador principal para control academico y operaciones.", Links: []string{"https://github.com/juansimancas007"}, DomainXP: map[string]int{"compilers": 700, "operating-systems": 600, "ai": 500}, GlobalXP: 1800, Level: 6, Streak: 30, Achievements: []string{"Admin Operativo", "Control de Moderacion"}},
		{ID: "u-instructor", Name: "Monitora Linux", Username: "monitora.linux", University: "Universidad de los Andes", Bio: "Monitoría académica enfocada en Linux internals, scheduler y memoria virtual.", Links: []string{}, Email: "u-instructor@seed.local", AvatarPreset: 1, Password: "", Role: domain.RoleInstructor, Plan: "", IsActive: true},
		{ID: "u-instructor-2", Name: "Monitor Kernel", Username: "monitor.kernel", University: "Universidad Nacional", Bio: "Apoyo en laboratorios de sistemas: debugging, procesos e IPC.", Links: []string{}, Email: "u-instructor-2@seed.local", AvatarPreset: 6, Password: "", Role: domain.RoleInstructor, Plan: "", IsActive: true},
	}

	if demoSeedEnabled() {
		bootstrap = append(bootstrap,
			domain.User{ID: "u-base", Name: "Estudiante Base", Username: "hornoautomatamago", Email: baseEmail, Password: basePassword, Role: domain.RoleUser, Plan: domain.PlanBase, IsActive: true, AvatarPreset: 2, University: "Universidad del Valle", Bio: "Estudiante autodidacta de compiladores y sistemas.", Links: []string{"https://leetcode.com"}, DomainXP: map[string]int{"compilers": 120, "operating-systems": 60, "ai": 30}, GlobalXP: 210, Level: 1, Streak: 4, Achievements: []string{"Primer Commit Mental"}},
		)
	}

	for _, item := range bootstrap {
		targetID := item.ID
		if item.Role == domain.RoleAdmin && adminEmailConfigured {
			adminEmailKey := strings.ToLower(strings.TrimSpace(item.Email))
			if ownerID, exists := s.usersByEmail[adminEmailKey]; exists && ownerID != item.ID {
				if duplicate, duplicateExists := s.users[ownerID]; duplicateExists {
					delete(s.users, ownerID)
					delete(s.usersByEmail, strings.ToLower(strings.TrimSpace(duplicate.Email)))
					if usernameKey := normalizeUsernameKey(duplicate.Username); usernameKey != "" {
						delete(s.usersByUsername, usernameKey)
					}
					delete(s.progress, ownerID)
					if _, err := s.db.Exec(`DELETE FROM users WHERE id = $1`, ownerID); err != nil {
						return err
					}
				}
			}
		}
		current, ok := s.users[targetID]
		if !ok {
			if existingID, exists := s.usersByEmail[strings.ToLower(strings.TrimSpace(item.Email))]; exists {
				targetID = existingID
				current = s.users[targetID]
				ok = true
			}
		}

		if !ok {
			current = item
			current.Password = ""
			targetID = item.ID
		}

		changed := false
		previousEmailKey := strings.ToLower(strings.TrimSpace(current.Email))
		current.ID = targetID
		if item.Role == domain.RoleAdmin && adminEmailConfigured {
			if strings.TrimSpace(current.Name) != strings.TrimSpace(item.Name) {
				current.Name = item.Name
				changed = true
			}
			if normalizeUsernameKey(current.Username) != normalizeUsernameKey(item.Username) {
				current.Username = item.Username
				changed = true
			}
			if strings.ToLower(strings.TrimSpace(current.Email)) != strings.ToLower(strings.TrimSpace(item.Email)) {
				current.Email = item.Email
				changed = true
			}
		}
		if strings.TrimSpace(current.Name) == "" {
			current.Name = item.Name
			changed = true
		}
		if strings.TrimSpace(current.Username) == "" {
			current.Username = item.Username
			changed = true
		}
		if strings.TrimSpace(current.Email) == "" {
			current.Email = item.Email
			changed = true
		}
		if strings.TrimSpace(current.University) == "" {
			current.University = item.University
			changed = true
		}
		if strings.TrimSpace(current.Bio) == "" {
			current.Bio = item.Bio
			changed = true
		}
		if current.Links == nil {
			current.Links = append([]string{}, item.Links...)
			changed = true
		}
		if current.DomainXP == nil {
			current.DomainXP = map[string]int{}
			for key, value := range item.DomainXP {
				current.DomainXP[key] = value
			}
			changed = true
		}
		if current.Achievements == nil {
			current.Achievements = append([]string{}, item.Achievements...)
			changed = true
		}
		if current.UnlockedItems == nil {
			current.UnlockedItems = []string{}
			changed = true
		}
		if current.EquippedBadges == nil {
			current.EquippedBadges = []string{}
			changed = true
		}
		if current.Role == "" || strings.EqualFold(string(current.Role), "student") {
			current.Role = item.Role
			changed = true
		}
		if current.Plan == "" {
			current.Plan = item.Plan
			changed = true
		}
		if current.Level <= 0 {
			current.Level = item.Level
			changed = true
		}
		if current.AvatarPreset <= 0 && item.AvatarPreset > 0 {
			current.AvatarPreset = item.AvatarPreset
			changed = true
		}

		seedPassword := strings.TrimSpace(item.Password)
		if seedPassword != "" {
			passwordNeedsSync := strings.TrimSpace(current.Password) == ""
			if !passwordNeedsSync {
				if item.Role == domain.RoleAdmin {
					passwordNeedsSync = bcrypt.CompareHashAndPassword([]byte(current.Password), []byte(seedPassword)) != nil
				}
			}
			if passwordNeedsSync {
				hashed, err := bcrypt.GenerateFromPassword([]byte(seedPassword), bcrypt.DefaultCost)
				if err != nil {
					return err
				}
				current.Password = string(hashed)
				changed = true
			}
		}

		s.users[current.ID] = current
		emailKey := strings.ToLower(strings.TrimSpace(current.Email))
		if previousEmailKey != "" && previousEmailKey != emailKey {
			delete(s.usersByEmail, previousEmailKey)
		}
		if emailKey != "" {
			s.usersByEmail[emailKey] = current.ID
		}
		usernameKey := normalizeUsernameKey(current.Username)
		if usernameKey != "" {
			s.usersByUsername[usernameKey] = current.ID
		}
		if _, exists := s.progress[current.ID]; !exists {
			s.progress[current.ID] = domain.Progress{
				UserID:             current.ID,
				CompletedLessons:   map[string]bool{},
				CompletedContent:   map[string]int{},
				LastCompletionDate: "",
			}
			changed = true
		}

		if changed {
			if err := persistUserWithDB(s.db, current); err != nil {
				return err
			}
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

func (s *MemoryStore) persistContentCatalog() error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistContentCatalogWithDB(db, s.contentCatalog)
}

func (s *MemoryStore) persistContentCatalogVersion(item domain.ContentCatalogVersion) error {
	db := s.db
	if db == nil {
		return nil
	}
	version, err := persistContentCatalogVersionWithDB(db, item)
	if err != nil {
		return err
	}
	if item.Version <= 0 || version > item.Version {
		item.Version = version
	}
	return nil
}

func (s *MemoryStore) persistContentCatalogState() error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistContentCatalogStateWithDB(db, s.publishedContentCatalogVersion)
}

func (s *MemoryStore) persistUser(user domain.User) error {
	db := s.db
	if db == nil {
		return nil
	}
	return persistUserWithDB(db, user)
}

func (s *MemoryStore) persistCourseEnrollment(item domain.CourseEnrollment) error {
	db := s.db
	if db == nil {
		return nil
	}
	_, err := db.Exec(`
INSERT INTO course_enrollments (user_id, course_id, status, created_at, updated_at)
VALUES ($1, $2, $3, $4, $5)
ON CONFLICT (user_id, course_id) DO UPDATE SET
	status = EXCLUDED.status,
	created_at = EXCLUDED.created_at,
	updated_at = EXCLUDED.updated_at
`, item.UserID, item.CourseID, string(item.Status), item.CreatedAt, item.UpdatedAt)
	return err
}

func (s *MemoryStore) loadCourseEnrollmentsLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`SELECT user_id, course_id, status, created_at, updated_at FROM course_enrollments`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string]domain.CourseEnrollment)
	for rows.Next() {
		var item domain.CourseEnrollment
		var status string
		if err := rows.Scan(&item.UserID, &item.CourseID, &status, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return err
		}
		item.Status = domain.EnrollmentStatus(strings.TrimSpace(status))
		items[enrollmentKey(item.UserID, item.CourseID)] = item
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.courseEnrollments = items
	return nil
}

func (s *MemoryStore) persistMentoringSession(item domain.MentoringSession) error {
	db := s.db
	if db == nil {
		return nil
	}
	courseIDsJSON, _ := json.Marshal(normalizeStringSlice(item.CourseIDs))
	_, err := db.Exec(`
INSERT INTO mentoring_sessions (
	id, monitor_id, monitor_name, monitor_username, course_id, course_ids, title, description, platform,
	session_url, recording_url, scheduled_at, duration_minutes, status, created_at, updated_at
)
VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16)
ON CONFLICT (id) DO UPDATE SET
	monitor_id = EXCLUDED.monitor_id,
	monitor_name = EXCLUDED.monitor_name,
	monitor_username = EXCLUDED.monitor_username,
	course_id = EXCLUDED.course_id,
	course_ids = EXCLUDED.course_ids,
	title = EXCLUDED.title,
	description = EXCLUDED.description,
	platform = EXCLUDED.platform,
	session_url = EXCLUDED.session_url,
	recording_url = EXCLUDED.recording_url,
	scheduled_at = EXCLUDED.scheduled_at,
	duration_minutes = EXCLUDED.duration_minutes,
	status = EXCLUDED.status,
	created_at = EXCLUDED.created_at,
	updated_at = EXCLUDED.updated_at
`, item.ID, item.MonitorID, item.MonitorName, item.MonitorUsername, item.CourseID, string(courseIDsJSON), item.Title, item.Description, string(item.Platform), item.SessionURL, item.RecordingURL, item.ScheduledAt, item.DurationMinutes, string(item.Status), item.CreatedAt, item.UpdatedAt)
	return err
}

func (s *MemoryStore) deleteMentoringSession(id string) error {
	db := s.db
	if db == nil {
		return nil
	}
	_, err := db.Exec(`DELETE FROM mentoring_sessions WHERE id = $1`, id)
	return err
}

func (s *MemoryStore) loadMentoringSessionsLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`
SELECT id, monitor_id, monitor_name, monitor_username, course_id, course_ids::text, title, description, platform, session_url, recording_url,
scheduled_at, duration_minutes, status, created_at, updated_at
FROM mentoring_sessions`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string]domain.MentoringSession)
	for rows.Next() {
		var item domain.MentoringSession
		var platform, status, courseIDsText string
		if err := rows.Scan(&item.ID, &item.MonitorID, &item.MonitorName, &item.MonitorUsername, &item.CourseID, &courseIDsText, &item.Title, &item.Description, &platform, &item.SessionURL, &item.RecordingURL, &item.ScheduledAt, &item.DurationMinutes, &status, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return err
		}
		_ = json.Unmarshal([]byte(courseIDsText), &item.CourseIDs)
		item.CourseIDs = normalizeStringSlice(item.CourseIDs)
		item.Platform = domain.SessionPlatform(strings.TrimSpace(platform))
		item.Status = domain.SessionStatus(strings.TrimSpace(status))
		if item.CourseID == "" && len(item.CourseIDs) > 0 {
			item.CourseID = item.CourseIDs[0]
		}
		if len(item.CourseIDs) == 0 && item.CourseID != "" {
			item.CourseIDs = []string{item.CourseID}
		}
		items[item.ID] = item
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.mentoringSessions = items
	return nil
}

func (s *MemoryStore) persistCourseMetadata(item domain.CourseMetadata) error {
	db := s.db
	if db == nil {
		return nil
	}
	learnJSON, _ := json.Marshal(item.WhatYouWillLearn)
	skillsJSON, _ := json.Marshal(item.Skills)
	_, err := db.Exec(`
INSERT INTO course_metadata (course_id, what_you_will_learn, skills, estimated_duration_hours, level, rating_average, rating_count, updated_at)
VALUES ($1, $2::jsonb, $3::jsonb, $4, $5, $6, $7, $8)
ON CONFLICT (course_id) DO UPDATE SET
	what_you_will_learn = EXCLUDED.what_you_will_learn,
	skills = EXCLUDED.skills,
	estimated_duration_hours = EXCLUDED.estimated_duration_hours,
	level = EXCLUDED.level,
	rating_average = EXCLUDED.rating_average,
	rating_count = EXCLUDED.rating_count,
	updated_at = EXCLUDED.updated_at
`, item.CourseID, string(learnJSON), string(skillsJSON), item.EstimatedDurationHours, string(item.Level), item.RatingAverage, item.RatingCount, item.UpdatedAt)
	return err
}

func (s *MemoryStore) loadCourseMetadataLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`SELECT course_id, what_you_will_learn::text, skills::text, estimated_duration_hours, level, rating_average, rating_count, updated_at FROM course_metadata`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string]domain.CourseMetadata)
	for rows.Next() {
		var item domain.CourseMetadata
		var learnText, skillText, level string
		if err := rows.Scan(&item.CourseID, &learnText, &skillText, &item.EstimatedDurationHours, &level, &item.RatingAverage, &item.RatingCount, &item.UpdatedAt); err != nil {
			return err
		}
		_ = json.Unmarshal([]byte(learnText), &item.WhatYouWillLearn)
		_ = json.Unmarshal([]byte(skillText), &item.Skills)
		item.Level = domain.CourseLevel(strings.TrimSpace(level))
		items[item.CourseID] = item
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.courseMetadata = items
	return nil
}

func (s *MemoryStore) persistCourseReview(item domain.CourseReview) error {
	db := s.db
	if db == nil {
		return nil
	}
	_, err := db.Exec(`
INSERT INTO course_reviews (id, course_id, user_id, user_name, rating, comment, created_at, updated_at)
VALUES ($1,$2,$3,$4,$5,$6,$7,$8)
ON CONFLICT (id) DO UPDATE SET
	course_id = EXCLUDED.course_id,
	user_id = EXCLUDED.user_id,
	user_name = EXCLUDED.user_name,
	rating = EXCLUDED.rating,
	comment = EXCLUDED.comment,
	created_at = EXCLUDED.created_at,
	updated_at = EXCLUDED.updated_at
`, item.ID, item.CourseID, item.UserID, item.UserName, item.Rating, item.Comment, item.CreatedAt, item.UpdatedAt)
	return err
}

func (s *MemoryStore) persistUserProgress(item domain.Progress) error {
	db := s.db
	if db == nil {
		return nil
	}
	lessonsJSON, _ := json.Marshal(item.CompletedLessons)
	contentJSON, _ := json.Marshal(item.CompletedContent)
	_, err := db.Exec(`
INSERT INTO user_progress (user_id, completed_lessons, completed_content, last_completion_date)
VALUES ($1, $2::jsonb, $3::jsonb, $4)
ON CONFLICT (user_id) DO UPDATE SET
	completed_lessons = EXCLUDED.completed_lessons,
	completed_content = EXCLUDED.completed_content,
	last_completion_date = EXCLUDED.last_completion_date
`, item.UserID, string(lessonsJSON), string(contentJSON), item.LastCompletionDate)
	return err
}

func (s *MemoryStore) loadUserProgressLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`SELECT user_id, completed_lessons::text, completed_content::text, last_completion_date FROM user_progress`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string]domain.Progress)
	for rows.Next() {
		var userID, lessonsText, contentText, lastDate string
		if err := rows.Scan(&userID, &lessonsText, &contentText, &lastDate); err != nil {
			return err
		}
		item := domain.Progress{
			UserID:             userID,
			CompletedLessons:   map[string]bool{},
			CompletedContent:   map[string]int{},
			LastCompletionDate: lastDate,
		}
		_ = json.Unmarshal([]byte(lessonsText), &item.CompletedLessons)
		_ = json.Unmarshal([]byte(contentText), &item.CompletedContent)
		items[userID] = item
	}
	if err := rows.Err(); err != nil {
		return err
	}
	for userID, item := range items {
		s.progress[userID] = item
	}
	return nil
}

func (s *MemoryStore) persistCourseProgress(item domain.CourseProgress) error {
	db := s.db
	if db == nil {
		return nil
	}
	scoresJSON, _ := json.Marshal(item.ActivityScores)
	_, err := db.Exec(`
INSERT INTO course_progress (user_id, course_id, class_index, page_index, view_mode, activity_scores, completed, updated_at)
VALUES ($1,$2,$3,$4,$5,$6::jsonb,$7,$8)
ON CONFLICT (user_id, course_id) DO UPDATE SET
	class_index = EXCLUDED.class_index,
	page_index = EXCLUDED.page_index,
	view_mode = EXCLUDED.view_mode,
	activity_scores = EXCLUDED.activity_scores,
	completed = EXCLUDED.completed,
	updated_at = EXCLUDED.updated_at
`, item.UserID, item.CourseID, item.ClassIndex, item.PageIndex, item.ViewMode, string(scoresJSON), item.Completed, item.UpdatedAt)
	return err
}

func (s *MemoryStore) loadCourseProgressLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`SELECT user_id, course_id, class_index, page_index, view_mode, activity_scores::text, completed, updated_at FROM course_progress`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string]domain.CourseProgress)
	for rows.Next() {
		var item domain.CourseProgress
		var scoresText string
		if err := rows.Scan(&item.UserID, &item.CourseID, &item.ClassIndex, &item.PageIndex, &item.ViewMode, &scoresText, &item.Completed, &item.UpdatedAt); err != nil {
			return err
		}
		item.ActivityScores = map[string]int{}
		_ = json.Unmarshal([]byte(scoresText), &item.ActivityScores)
		items[courseProgressKey(item.UserID, item.CourseID)] = item
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.courseProgress = items
	return nil
}

func (s *MemoryStore) loadCourseReviewsLocked() error {
	if s.db == nil {
		return nil
	}
	rows, err := s.db.Query(`SELECT id, course_id, user_id, user_name, rating, comment, created_at, updated_at FROM course_reviews ORDER BY created_at DESC`)
	if err != nil {
		return err
	}
	defer rows.Close()
	items := make(map[string][]domain.CourseReview)
	for rows.Next() {
		var item domain.CourseReview
		if err := rows.Scan(&item.ID, &item.CourseID, &item.UserID, &item.UserName, &item.Rating, &item.Comment, &item.CreatedAt, &item.UpdatedAt); err != nil {
			return err
		}
		items[item.CourseID] = append(items[item.CourseID], item)
	}
	if err := rows.Err(); err != nil {
		return err
	}
	s.courseReviews = items
	return nil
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

func persistUserWithDB(db *sql.DB, user domain.User) error {
	domainXP := user.DomainXP
	if domainXP == nil {
		domainXP = map[string]int{}
	}
	domainXPJSON, err := json.Marshal(domainXP)
	if err != nil {
		domainXPJSON = []byte("{}")
	}

	links := user.Links
	if links == nil {
		links = []string{}
	}
	monitorCourseIDs := user.MonitorCourseIDs
	if monitorCourseIDs == nil {
		monitorCourseIDs = []string{}
	}
	achievements := user.Achievements
	if achievements == nil {
		achievements = []string{}
	}
	unlockedItems := user.UnlockedItems
	if unlockedItems == nil {
		unlockedItems = []string{}
	}
	equippedBadges := user.EquippedBadges
	if equippedBadges == nil {
		equippedBadges = []string{}
	}

	_, err = db.Exec(`
INSERT INTO users (
	id,
	name,
	username,
	university,
	bio,
	links,
	email,
	avatar_preset,
	password_hash,
	role,
	plan,
	is_active,
	monitor_course_ids,
	hours_taught,
	global_xp,
	domain_xp,
	level,
	streak,
	achievements,
	unlocked_items,
	equipped_frame,
	equipped_badge,
	equipped_badges,
	equipped_icon,
	mentoring_sessions_used,
	updated_at
)
VALUES (
	$1, $2, $3, $4, $5, $6, $7, $8, $9,
	$10, $11, $12, $13, $14, $15, $16::jsonb, $17,
	$18, $19, $20, $21, $22, $23, $24, $25, NOW()
)
ON CONFLICT (id) DO UPDATE SET
	name = EXCLUDED.name,
	username = EXCLUDED.username,
	university = EXCLUDED.university,
	bio = EXCLUDED.bio,
	links = EXCLUDED.links,
	email = EXCLUDED.email,
	avatar_preset = EXCLUDED.avatar_preset,
	password_hash = EXCLUDED.password_hash,
	role = EXCLUDED.role,
	plan = EXCLUDED.plan,
	is_active = EXCLUDED.is_active,
	monitor_course_ids = EXCLUDED.monitor_course_ids,
	hours_taught = EXCLUDED.hours_taught,
	global_xp = EXCLUDED.global_xp,
	domain_xp = EXCLUDED.domain_xp,
	level = EXCLUDED.level,
	streak = EXCLUDED.streak,
	achievements = EXCLUDED.achievements,
	unlocked_items = EXCLUDED.unlocked_items,
	equipped_frame = EXCLUDED.equipped_frame,
	equipped_badge = EXCLUDED.equipped_badge,
	equipped_badges = EXCLUDED.equipped_badges,
	equipped_icon = EXCLUDED.equipped_icon,
	mentoring_sessions_used = EXCLUDED.mentoring_sessions_used,
	updated_at = NOW()
`,
		user.ID,
		user.Name,
		user.Username,
		user.University,
		user.Bio,
		links,
		user.Email,
		user.AvatarPreset,
		user.Password,
		string(user.Role),
		string(user.Plan),
		user.IsActive,
		monitorCourseIDs,
		user.HoursTaught,
		user.GlobalXP,
		string(domainXPJSON),
		user.Level,
		user.Streak,
		achievements,
		unlockedItems,
		user.EquippedFrame,
		user.EquippedBadge,
		equippedBadges,
		user.EquippedIcon,
		user.MentoringSessionsUsed,
	)
	return err
}

func persistContentCatalogWithDB(db *sql.DB, payload []byte) error {
	if len(payload) == 0 {
		payload = []byte("[]")
	}
	_, err := db.Exec(`
INSERT INTO lms_content_catalog (id, payload, updated_at)
VALUES ('default', $1::jsonb, NOW())
ON CONFLICT (id) DO UPDATE SET
	payload = EXCLUDED.payload,
	updated_at = EXCLUDED.updated_at
`, string(payload))
	return err
}

func persistContentCatalogVersionWithDB(db *sql.DB, item domain.ContentCatalogVersion) (int, error) {
	if len(item.Payload) == 0 {
		item.Payload = []byte("[]")
	}

	var version int
	err := db.QueryRow(`
INSERT INTO lms_content_catalog_versions (actor_id, payload, created_at)
VALUES ($1, $2::jsonb, $3)
RETURNING version
`, item.ActorID, string(item.Payload), item.CreatedAt).Scan(&version)

	return version, err
}

func persistContentCatalogStateWithDB(db *sql.DB, publishedVersion int) error {
	_, err := db.Exec(`
INSERT INTO lms_content_catalog_state (id, published_version, updated_at)
VALUES ('default', $1, NOW())
ON CONFLICT (id) DO UPDATE SET
	published_version = EXCLUDED.published_version,
	updated_at = EXCLUDED.updated_at
`, publishedVersion)
	return err
}

func decodeJSONStringArray(raw []byte) []string {
	if len(raw) == 0 {
		return []string{}
	}

	items := make([]string, 0)
	if err := json.Unmarshal(raw, &items); err != nil {
		return []string{}
	}
	return items
}

func logPersistenceError(operation string, err error) {
	if err == nil {
		return
	}
	log.Printf("persistence %s error: %v", operation, err)
}
