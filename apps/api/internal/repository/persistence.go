package repository

import (
	"database/sql"
	"errors"
	"log"
	"time"

	_ "github.com/jackc/pgx/v5/stdlib"
)

func NewPostgresRepositoryWithPersistence(databaseURL, redisAddr string) *PostgresRepository {
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		log.Fatalf("failed to open database: %v", err)
	}

	// Configure connection pool
	db.SetMaxOpenConns(25)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(5 * time.Minute)
	db.SetConnMaxIdleTime(2 * time.Minute)

	// Wait for DB and run schema
	if err := waitAndMigrate(db); err != nil {
		log.Fatalf("failed to migrate database: %v", err)
	}

	return NewPostgresRepository(db, redisAddr)
}

func waitAndMigrate(db *sql.DB) error {
	const attempts = 30
	for attempt := 1; attempt <= attempts; attempt++ {
		if err := db.Ping(); err != nil {
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}

		if err := ensurePersistenceSchema(db); err != nil {
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}
		return nil
	}
	return errors.New("database unavailable")
}

func ensurePersistenceSchema(db *sql.DB) error {
	_, err := db.Exec(`
CREATE TABLE IF NOT EXISTS users (
	id TEXT PRIMARY KEY,
	name TEXT NOT NULL DEFAULT '',
	username TEXT NOT NULL DEFAULT '',
	university TEXT NOT NULL DEFAULT '',
	bio TEXT NOT NULL DEFAULT '',
	links JSONB NOT NULL DEFAULT '[]'::jsonb,
	email TEXT NOT NULL,
	avatar_preset INT NOT NULL DEFAULT 0,
	password_hash TEXT NOT NULL DEFAULT '',
	role TEXT NOT NULL,
	plan TEXT DEFAULT 'base',
	is_active BOOLEAN NOT NULL DEFAULT TRUE,
	monitor_course_ids JSONB NOT NULL DEFAULT '[]'::jsonb,
	hours_taught DOUBLE PRECISION NOT NULL DEFAULT 0,
	global_xp INT NOT NULL DEFAULT 0,
	domain_xp JSONB NOT NULL DEFAULT '{}'::jsonb,
	level INT NOT NULL DEFAULT 1,
	streak INT NOT NULL DEFAULT 0,
	achievements JSONB NOT NULL DEFAULT '[]'::jsonb,
	unlocked_items JSONB NOT NULL DEFAULT '[]'::jsonb,
	equipped_frame TEXT NOT NULL DEFAULT '',
	equipped_badge TEXT NOT NULL DEFAULT '',
	equipped_badges JSONB NOT NULL DEFAULT '[]'::jsonb,
	equipped_icon TEXT NOT NULL DEFAULT '',
	mentoring_sessions_used INT NOT NULL DEFAULT 0,
	execution_credits INT NOT NULL DEFAULT 10,
	execution_credits_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS learning_paths (
	id TEXT PRIMARY KEY,
	slug TEXT UNIQUE NOT NULL,
	domain TEXT NOT NULL,
	title TEXT NOT NULL,
	description TEXT NOT NULL,
	level TEXT NOT NULL,
	module_ids TEXT[] NOT NULL DEFAULT '{}'::text[]
);

CREATE TABLE IF NOT EXISTS guided_courses (
	id TEXT PRIMARY KEY,
	learning_path_id TEXT NOT NULL REFERENCES learning_paths(id),
	title TEXT NOT NULL,
	description TEXT NOT NULL,
	video_url TEXT NOT NULL DEFAULT '',
	requires_plan TEXT NOT NULL DEFAULT 'base',
	module_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	monitor_ids TEXT[] NOT NULL DEFAULT '{}'::text[]
);

CREATE TABLE IF NOT EXISTS modules (
	id TEXT PRIMARY KEY,
	learning_path_id TEXT NOT NULL REFERENCES learning_paths(id),
	guided_course_id TEXT REFERENCES guided_courses(id),
	title TEXT NOT NULL,
	"order" INT NOT NULL,
	lesson_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lessons (
	id TEXT PRIMARY KEY,
	module_id TEXT NOT NULL REFERENCES modules(id),
	title TEXT NOT NULL,
	summary TEXT NOT NULL,
	theory TEXT NOT NULL,
	video_url TEXT NOT NULL DEFAULT '',
	monitor_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	content_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS content_items (
	id TEXT PRIMARY KEY,
	lesson_id TEXT NOT NULL REFERENCES lessons(id),
	type TEXT NOT NULL,
	title TEXT NOT NULL,
	statement TEXT NOT NULL,
	language TEXT NOT NULL,
	runtime_profile TEXT NOT NULL DEFAULT 'minimal',
	test_cases JSONB NOT NULL DEFAULT '[]'::jsonb,
	xp_reward INT NOT NULL DEFAULT 10,
	execution_timeout_seconds INT NOT NULL DEFAULT 10,
	consumes_execution_quota BOOLEAN NOT NULL DEFAULT TRUE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS course_enrollments (
	user_id TEXT NOT NULL REFERENCES users(id),
	course_id TEXT NOT NULL REFERENCES guided_courses(id),
	status TEXT NOT NULL DEFAULT 'enrolled',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	PRIMARY KEY (user_id, course_id)
);

CREATE TABLE IF NOT EXISTS mentoring_sessions (
	id TEXT PRIMARY KEY,
	monitor_id TEXT NOT NULL REFERENCES users(id),
	monitor_name TEXT NOT NULL,
	monitor_username TEXT NOT NULL,
	course_id TEXT,
	course_ids TEXT[] NOT NULL DEFAULT '{}'::text[],
	title TEXT NOT NULL,
	description TEXT NOT NULL,
	platform TEXT NOT NULL,
	session_url TEXT NOT NULL,
	recording_url TEXT NOT NULL DEFAULT '',
	scheduled_at TIMESTAMPTZ NOT NULL,
	duration_minutes INT NOT NULL DEFAULT 60,
	status TEXT NOT NULL DEFAULT 'upcoming',
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS mentoring_bookings (
	user_id TEXT NOT NULL REFERENCES users(id),
	session_id TEXT NOT NULL REFERENCES mentoring_sessions(id),
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	PRIMARY KEY (user_id, session_id)
);

CREATE TABLE IF NOT EXISTS community_posts (
	id TEXT PRIMARY KEY,
	author_id TEXT NOT NULL REFERENCES users(id),
	author_name TEXT NOT NULL,
	category TEXT NOT NULL,
	title TEXT NOT NULL,
	body TEXT NOT NULL,
	hidden BOOLEAN NOT NULL DEFAULT FALSE,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS community_replies (
	id TEXT PRIMARY KEY,
	post_id TEXT NOT NULL REFERENCES community_posts(id),
	author_id TEXT NOT NULL REFERENCES users(id),
	author_name TEXT NOT NULL,
	author_avatar_preset INT NOT NULL DEFAULT 0,
	body TEXT NOT NULL,
	verified_by_monitor BOOLEAN NOT NULL DEFAULT FALSE,
	verified_by TEXT,
	verified_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS shop_items (
	id TEXT PRIMARY KEY,
	kind TEXT NOT NULL,
	name TEXT NOT NULL,
	description TEXT NOT NULL,
	xp_price INT NOT NULL,
	rarity TEXT NOT NULL DEFAULT 'common',
	preview TEXT NOT NULL DEFAULT ''
);

CREATE TABLE IF NOT EXISTS content_proposals (
	id TEXT PRIMARY KEY,
	author_id TEXT NOT NULL REFERENCES users(id),
	author_name TEXT NOT NULL,
	author_role TEXT NOT NULL,
	target TEXT NOT NULL,
	operation TEXT NOT NULL,
	entity_id TEXT,
	title TEXT NOT NULL,
	summary TEXT NOT NULL,
	status TEXT NOT NULL DEFAULT 'pending',
	payload JSONB NOT NULL DEFAULT '{}'::jsonb,
	review_note TEXT NOT NULL DEFAULT '',
	reviewed_by TEXT,
	reviewed_at TIMESTAMPTZ,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lms_content_catalog (
	id TEXT PRIMARY KEY DEFAULT 'default',
	payload JSONB NOT NULL DEFAULT '[]'::jsonb,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lms_content_catalog_versions (
	version SERIAL PRIMARY KEY,
	actor_id TEXT NOT NULL,
	payload JSONB NOT NULL,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS lms_content_catalog_state (
	id TEXT PRIMARY KEY DEFAULT 'default',
	published_version INT NOT NULL DEFAULT 0,
	updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS audit_logs (
	id TEXT PRIMARY KEY,
	actor_id TEXT NOT NULL,
	action TEXT NOT NULL,
	entity TEXT NOT NULL,
	entity_id TEXT NOT NULL,
	meta JSONB NOT NULL DEFAULT '{}'::jsonb,
	created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO shop_items (id, kind, name, description, xp_price, rarity) VALUES
('icon-default-terminal', 'icon', 'Cursor Terminal', 'El ícono clásico de terminal. Simple, directo, funcional.', 0, 'base'),
('icon-stack-rider', 'icon', 'Stack Rider', 'Para quienes dominan la pila de llamadas sin pestañear.', 150, 'common'),
('icon-quantum-scan', 'icon', 'Quantum Scan', 'Escaneo profundo. Ideal para mentes analíticas.', 400, 'rare'),
('icon-arc-crown', 'icon', 'Arc Crown', 'Corona de arco voltaico. Reservada para élite técnica.', 800, 'epic'),
('frame-neon-grid', 'frame', 'Neon Grid', 'Marco con rejilla neón. Brilla en cualquier ranking.', 200, 'common'),
('frame-carbon', 'frame', 'Carbon Shell', 'Fibra de carbono digital. Resistente y elegante.', 500, 'rare'),
('frame-solar-ring', 'frame', 'Solar Ring', 'Anillo solar radiante. El marco más codiciado de la plataforma.', 1000, 'epic'),
('badge-bootcamp', 'badge', 'Bootcamp Core', 'Completaste tu primer módulo. El viaje apenas comienza.', 100, 'common'),
('badge-seven-day', 'badge', 'Racha 7D', 'Siete días consecutivos de práctica. Disciplina real.', 350, 'rare'),
('badge-mentor-sigil', 'badge', 'Mentor Sigil', 'Sello de mentor. Reconocido por ayudar a otros estudiantes.', 500, 'rare'),
('badge-compiler-ace', 'badge', 'Compiler Ace', 'As del compilador. Dominio absoluto de la cadena de compilación.', 750, 'epic')
ON CONFLICT (id) DO UPDATE SET 
	kind = EXCLUDED.kind,
	name = EXCLUDED.name,
	description = EXCLUDED.description,
	xp_price = EXCLUDED.xp_price,
	rarity = EXCLUDED.rarity;
`)
	return err
}
