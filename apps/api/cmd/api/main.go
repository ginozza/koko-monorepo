package main

import (
	"log"
	"net/http"
	"os"

	httpdelivery "koko/api/internal/http"
	"koko/api/internal/repository"
	"koko/api/internal/usecase"
)

func main() {
	port := envOrDefault("PORT", "8080")
	jwtSecret := envOrDefault("JWT_SECRET", "dev-secret-change-me")
	executorURL := envOrDefault("EXECUTOR_URL", "http://localhost:8081")
	databaseURL := envOrDefault("DATABASE_URL", "postgres://koko:koko@localhost:5432/koko?sslmode=disable")
	redisAddr := envOrDefault("REDIS_ADDR", "localhost:6379")
	googleClientID := envOrDefault("GOOGLE_CLIENT_ID", "")
	allowedOrigin := envOrDefault("ALLOWED_ORIGIN", "http://localhost:3000")

	// Use PostgresRepository
	repo := repository.NewPostgresRepositoryWithPersistence(databaseURL, redisAddr)
	service := usecase.NewPlatformService(repo, jwtSecret, executorURL, googleClientID)

	handler := httpdelivery.NewHandler(service, allowedOrigin)

	server := &http.Server{
		Addr:    ":" + port,
		Handler: handler.Router(),
	}

	log.Printf("Koko API listening on %s", server.Addr)
	if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
		log.Fatalf("api server error: %v", err)
	}
}

func envOrDefault(key, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}
