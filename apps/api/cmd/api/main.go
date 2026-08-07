package main

import (
	"context"
	"log"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	httpdelivery "koko/api/internal/http"
	"koko/api/internal/ai"
	"koko/api/internal/mail"
	"koko/api/internal/repository"
	"koko/api/internal/usecase"
)

func main() {
	port := envOrDefault("PORT", "8080")
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET environment variable is required")
	}
	executorURL := envOrDefault("EXECUTOR_URL", "http://localhost:8081")
	databaseURL := envOrDefault("DATABASE_URL", "postgres://koko:koko@localhost:5432/koko?sslmode=disable")
	redisAddr := envOrDefault("REDIS_ADDR", "localhost:6379")
	redisPassword := os.Getenv("REDIS_PASSWORD")
	executorToken := envOrDefault("EXECUTOR_TOKEN", "")
	googleClientID := envOrDefault("GOOGLE_CLIENT_ID", "")
	allowedOrigin := envOrDefault("ALLOWED_ORIGIN", "http://localhost:3000")
	migrationsPath := envOrDefault("MIGRATIONS_PATH", "/migrations")

	smtpHost := envOrDefault("SMTP_HOST", "")
	smtpPort := envOrDefault("SMTP_PORT", "587")
	smtpUser := envOrDefault("SMTP_USER", "")
	smtpPass := envOrDefault("SMTP_PASS", "")
	smtpFrom := envOrDefault("SMTP_FROM", "Koko <noreply@kokoacademy.xyz>")

	paymentProvider := envOrDefault("PAYMENT_PROVIDER", "")
	paymentProviderKey := envOrDefault("PAYMENT_PROVIDER_KEY", "")
	paymentProviderSecret := envOrDefault("PAYMENT_PROVIDER_SECRET", "")
	paymentWebhookSecret := envOrDefault("PAYMENT_WEBHOOK_SECRET", "")

	repo := repository.NewPostgresRepositoryWithPersistence(databaseURL, redisAddr, redisPassword, migrationsPath)
	mailer := mail.NewMailer(smtpHost, smtpPort, smtpUser, smtpPass, smtpFrom)
	paymentConfig := usecase.PaymentConfig{
		Provider:       paymentProvider,
		ProviderKey:    paymentProviderKey,
		ProviderSecret: paymentProviderSecret,
		WebhookSecret:  paymentWebhookSecret,
	}
	founderName := envOrDefault("FOUNDER_NAME", "Juan M. Simancas Martínez")
	service := usecase.NewPlatformService(repo, jwtSecret, executorURL, executorToken, googleClientID, founderName, mailer, paymentConfig)
	service.SeedDemoUsers()

	// Sync all published courses from catalog to PostgreSQL on startup
	log.Println("Syncing published courses from catalog to database...")
	if synced, failed, err := service.SyncAllPublishedCourses(); err != nil {
		log.Printf("Warning: course sync failed: %v", err)
	} else {
		log.Printf("Course sync completed: %d synced, %d failed", synced, failed)
	}

	nvidiaKey := os.Getenv("NVIDIA_API_KEY")
	nvidiaModel := envOrDefault("NVIDIA_MODEL", "")
	service.AIService = ai.NewAIService(nvidiaKey, nvidiaModel)

	handler := httpdelivery.NewHandler(service, allowedOrigin)

	// Production safety warnings
	if paymentWebhookSecret == "" && os.Getenv("APP_ENV") == "production" {
		log.Printf("WARNING: PAYMENT_WEBHOOK_SECRET is empty — webhooks will be accepted without signature verification")
	}

	server := &http.Server{
		Addr:        ":" + port,
		Handler:     handler.Router(),
		ReadTimeout: 10 * time.Second,
		// WriteTimeout is intentionally 0 — SSE streaming endpoints write data over many minutes,
		// and each handler manages its own timeout via transport-level settings.
		WriteTimeout: 0,
		IdleTimeout:  120 * time.Second,
	}

	ctx, stop := signal.NotifyContext(context.Background(), syscall.SIGINT, syscall.SIGTERM)
	defer stop()

	go func() {
		log.Printf("Koko API listening on %s", server.Addr)
		if err := server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Fatalf("api server error: %v", err)
		}
	}()

	<-ctx.Done()
	log.Println("Shutting down...")
	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	if err := server.Shutdown(shutdownCtx); err != nil {
		log.Fatalf("shutdown error: %v", err)
	}
}

func envOrDefault(key, fallback string) string {
	value := os.Getenv(key)
	if value == "" {
		return fallback
	}
	return value
}
