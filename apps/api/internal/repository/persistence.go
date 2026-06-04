package repository

import (
	"database/sql"
	"errors"
	"log"
	"time"

	"github.com/golang-migrate/migrate/v4"
	"github.com/golang-migrate/migrate/v4/database/postgres"
	_ "github.com/golang-migrate/migrate/v4/source/file"
	_ "github.com/jackc/pgx/v5/stdlib"
)

func NewPostgresRepositoryWithPersistence(databaseURL, redisAddr, redisPassword, migrationsPath string) *PostgresRepository {
	db, err := sql.Open("pgx", databaseURL)
	if err != nil {
		log.Fatalf("failed to open database: %v", err)
	}

	db.SetMaxOpenConns(50)
	db.SetMaxIdleConns(10)
	db.SetConnMaxLifetime(30 * time.Minute)
	db.SetConnMaxIdleTime(2 * time.Minute)

	if err := waitAndMigrate(db, databaseURL, migrationsPath); err != nil {
		log.Fatalf("failed to migrate database: %v", err)
	}

	return NewPostgresRepository(db, redisAddr, redisPassword)
}

func waitAndMigrate(db *sql.DB, databaseURL, migrationsPath string) error {
	const attempts = 30
	for attempt := 1; attempt <= attempts; attempt++ {
		if err := db.Ping(); err != nil {
			if attempt == attempts {
				return err
			}
			time.Sleep(1 * time.Second)
			continue
		}

		if err := runMigrations(db, databaseURL, migrationsPath); err != nil {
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

func runMigrations(db *sql.DB, databaseURL, migrationsPath string) error {
	driver, err := postgres.WithInstance(db, &postgres.Config{})
	if err != nil {
		return err
	}

	sourceURL := "file://" + migrationsPath
	m, err := migrate.NewWithDatabaseInstance(sourceURL, "postgres", driver)
	if err != nil {
		return err
	}

	if err := m.Up(); err != nil && !errors.Is(err, migrate.ErrNoChange) {
		return err
	}

	return nil
}
