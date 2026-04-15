package main

import (
	"log"
	"net/http"
	"os"

	httpdelivery "bajonivel/api/internal/http"
	"bajonivel/api/internal/repository"
	"bajonivel/api/internal/usecase"
)

func main() {
	port := envOrDefault("PORT", "8080")
	jwtSecret := envOrDefault("JWT_SECRET", "dev-secret-change-me")
	executorURL := envOrDefault("EXECUTOR_URL", "http://localhost:8081")
	databaseURL := envOrDefault("DATABASE_URL", "")
	googleClientID := envOrDefault("GOOGLE_CLIENT_ID", "")
	allowedOrigin := envOrDefault("ALLOWED_ORIGIN", "http://localhost:3000")
	liveKitURL := envOrDefault("LIVEKIT_URL", "")
	liveKitAPIKey := envOrDefault("LIVEKIT_API_KEY", "")
	liveKitAPISecret := envOrDefault("LIVEKIT_API_SECRET", "")

	store := repository.NewMemoryStoreWithPersistence(databaseURL)
	service := usecase.NewPlatformService(store, jwtSecret, executorURL, googleClientID)
	handler := httpdelivery.NewHandler(service, allowedOrigin, liveKitURL, liveKitAPIKey, liveKitAPISecret)

	server := &http.Server{
		Addr:    ":" + port,
		Handler: handler.Router(),
	}

	log.Printf("BAJONIVEL API listening on %s", server.Addr)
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
