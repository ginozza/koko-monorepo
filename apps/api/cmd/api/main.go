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

	store := repository.NewMemoryStore()
	service := usecase.NewPlatformService(store, jwtSecret, executorURL)
	handler := httpdelivery.NewHandler(service)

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
