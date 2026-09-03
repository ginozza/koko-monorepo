package http

import (
	"bytes"
	"context"
	"encoding/json"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"strconv"
	"strings"
	"time"

	"koko/api/internal/domain"
	"koko/api/internal/usecase"
)

type contextKey string

const userContextKey contextKey = "requestUser"

var (
	appEnv       = strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	cookieSecure = strings.ToLower(strings.TrimSpace(os.Getenv("COOKIE_SECURE")))
)

func sessionCookieName() string {
	if appEnv == "production" || cookieSecure == "true" || cookieSecure == "1" {
		return "__Host-bn_session"
	}
	return "bn_session"
}

func csrfCookieName() string {
	if appEnv == "production" || cookieSecure == "true" || cookieSecure == "1" {
		return "__Host-csrf_token"
	}
	return "csrf_token"
}

func (h *Handler) RequireAuth(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		tokenValue, ok := extractAuthToken(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
			return
		}

		user, err := h.service.ParseToken(tokenValue)
		if err != nil {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
			return
		}
		if !legalAcceptanceExemptPath(r.URL.Path) && h.service.RequiresLegalReacceptance(user.ID) {
			writeJSON(w, http.StatusPreconditionRequired, map[string]string{"error": "debes aceptar los documentos legales vigentes"})
			return
		}

		ctx := context.WithValue(r.Context(), userContextKey, user)
		next.ServeHTTP(w, r.WithContext(ctx))
	})
}

func legalAcceptanceExemptPath(path string) bool {
	return path == "/auth/me" ||
		path == "/auth/logout" ||
		path == "/legal/acceptance-status" ||
		path == "/legal/acceptances"
}

func (h *Handler) OptionalAuth(r *http.Request) (domain.User, bool) {
	tokenValue, ok := extractAuthToken(r)
	if !ok {
		return domain.User{}, false
	}
	user, err := h.service.ParseToken(tokenValue)
	if err != nil {
		return domain.User{}, false
	}
	return user, true
}

func (h *Handler) LoginRateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		cfg := h.service.GetAuthRateLimitConfig()
		window := time.Duration(cfg.WindowSeconds) * time.Second
		maxEvents := cfg.MaxEvents
		if window <= 0 {
			window = 5 * time.Minute
		}
		if maxEvents <= 0 {
			maxEvents = 20
		}

		// Extract email from request body for a more precise rate limit key.
		// Re-body the request so downstream handlers can still read it.
		bodyBytes, _ := io.ReadAll(r.Body)
		r.Body = io.NopCloser(bytes.NewReader(bodyBytes))

		var body struct {
			Email string `json:"email"`
		}
		identifier := clientIP(r) // fallback when email is not present
		if json.Unmarshal(bodyBytes, &body) == nil && body.Email != "" {
			identifier = body.Email
		}

		key := "login:" + identifier
		allowed, retryAfter, err := h.service.CheckAuthRateLimit(key, maxEvents, window)
		if err != nil {
			log.Printf("rate limit check failed (fail-closed for auth login): %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
			return
		}
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(int(retryAfter.Seconds())))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too many requests"})
			return
		}

		next.ServeHTTP(w, r)
	})
}

func (h *Handler) MonitorLoginRateLimit(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		window := 10 * time.Minute
		maxEvents := 8

		// Extract email from request body for a more precise rate limit key.
		bodyBytes, _ := io.ReadAll(r.Body)
		r.Body = io.NopCloser(bytes.NewReader(bodyBytes))

		var body struct {
			Email string `json:"email"`
		}
		identifier := clientIP(r) // fallback when email is not present
		if json.Unmarshal(bodyBytes, &body) == nil && body.Email != "" {
			identifier = body.Email
		}

		key := "monitor_login:" + identifier
		allowed, retryAfter, err := h.service.CheckAuthRateLimit(key, maxEvents, window)
		if err != nil {
			log.Printf("rate limit check failed (fail-closed for auth monitor login): %v", err)
			writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
			return
		}
		if !allowed {
			w.Header().Set("Retry-After", strconv.Itoa(int(retryAfter.Seconds())))
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "too many requests"})
			return
		}

		next.ServeHTTP(w, r)
	})
}

func (h *Handler) RequireRoles(roles ...domain.Role) func(http.Handler) http.Handler {
	allowed := make(map[domain.Role]bool, len(roles))
	for _, role := range roles {
		allowed[role] = true
	}

	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			user, ok := currentUser(r)
			if !ok {
				writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "usuario no autenticado"})
				return
			}
			if !allowed[user.Role] {
				_ = h.service.RecordAccessAttempt(user.ID, usecase.AccessAttemptAuditRequest{
					Target:  r.Method + " " + r.URL.Path,
					Outcome: "denied",
					Source:  "api_role_guard",
					Reason:  "insufficient_role:" + string(user.Role),
				})
				writeJSON(w, http.StatusForbidden, map[string]string{"error": "rol insuficiente"})
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// CommunityRateLimit limits GET requests to community endpoints (60 req/min per IP).
func (h *Handler) CommunityRateLimit(next http.Handler) http.Handler {
	return h.rateLimitMiddleware("community_read", 60, 1*time.Minute)(next)
}

// PostRateLimit limits post creation (3 req/min per user).
func (h *Handler) PostRateLimit(next http.Handler) http.Handler {
	return h.rateLimitMiddleware("post", 3, 1*time.Minute)(next)
}

// ReplyRateLimit limits reply creation (5 req/min per user).
func (h *Handler) ReplyRateLimit(next http.Handler) http.Handler {
	return h.rateLimitMiddleware("reply", 5, 1*time.Minute)(next)
}

func (h *Handler) rateLimitMiddleware(prefix string, limit int, window time.Duration) func(http.Handler) http.Handler {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			identifier := clientIP(r)
			if user, ok := currentUser(r); ok {
				identifier = user.ID
			}
			key := prefix + ":" + identifier
			allowed, retryAfter, err := h.service.CheckAuthRateLimit(key, limit, window)
			if err != nil {
				next.ServeHTTP(w, r)
				return
			}
			if !allowed {
				w.Header().Set("Retry-After", strconv.Itoa(int(retryAfter.Seconds())))
				writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiadas peticiones"})
				return
			}
			next.ServeHTTP(w, r)
		})
	}
}

// RequirePlan blocks requests from users without an active subscription plan.
// Admins and instructors are exempt so they can always manage the platform.
func (h *Handler) RequirePlan(next http.Handler) http.Handler {
	validPlans := map[domain.Plan]bool{
		domain.PlanBase:      true,
		domain.PlanPro:       true,
		domain.PlanPlus:      true,
		domain.PlanFreeTrial: true,
	}

	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, ok := currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
			return
		}

		// Admins and instructors always pass — they need platform access to manage content.
		if user.Role == domain.RoleAdmin || user.Role == domain.RoleInstructor {
			next.ServeHTTP(w, r)
			return
		}

		if user.PlanExpiresAt != nil && time.Now().After(*user.PlanExpiresAt) {
			_ = h.service.RecordAccessAttempt(user.ID, usecase.AccessAttemptAuditRequest{
				Target:  r.Method + " " + r.URL.Path,
				Outcome: "denied",
				Source:  "api_plan_guard",
				Reason:  "plan_expired",
			})
			writeJSON(w, http.StatusForbidden, map[string]string{
				"error":    "tu suscripcion ha expirado",
				"redirect": "/billing",
			})
			return
		}

		if user.Plan == domain.PlanFreeTrial && user.TrialSandboxCompleted {
			_ = h.service.RecordAccessAttempt(user.ID, usecase.AccessAttemptAuditRequest{
				Target:  r.Method + " " + r.URL.Path,
				Outcome: "denied",
				Source:  "api_plan_guard",
				Reason:  "free_trial_completed",
			})
			writeJSON(w, http.StatusForbidden, map[string]string{
				"error":    "tu prueba gratuita ha finalizado",
				"redirect": "/billing",
			})
			return
		}

		if !validPlans[user.Plan] {
			_ = h.service.RecordAccessAttempt(user.ID, usecase.AccessAttemptAuditRequest{
				Target:  r.Method + " " + r.URL.Path,
				Outcome: "denied",
				Source:  "api_plan_guard",
				Reason:  "no_active_plan",
			})
			writeJSON(w, http.StatusForbidden, map[string]string{
				"error":    "se requiere una suscripción activa",
				"redirect": "/billing",
			})
			return
		}

		next.ServeHTTP(w, r)
	})
}

func currentUser(r *http.Request) (domain.User, bool) {
	user, ok := r.Context().Value(userContextKey).(domain.User)
	return user, ok
}

func (h *Handler) corsMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		origin := r.Header.Get("Origin")
		allowedOrigins := h.parsedAllowedOrigins

		if origin == "" {
			w.Header().Set("Access-Control-Allow-Origin", allowedOrigins[0])
		} else if isAllowedOrigin(origin, allowedOrigins) {
			w.Header().Set("Access-Control-Allow-Origin", origin)
		}

		w.Header().Set("Vary", "Origin")
		w.Header().Set("Access-Control-Allow-Methods", "GET,POST,PATCH,PUT,DELETE,OPTIONS")
		w.Header().Set("Access-Control-Allow-Headers", "Content-Type,Authorization")
		w.Header().Set("Access-Control-Expose-Headers", "X-Total-Count,X-Page,X-Page-Size")
		w.Header().Set("Access-Control-Allow-Credentials", "true")
		if r.Method == http.MethodOptions {
			w.WriteHeader(http.StatusNoContent)
			return
		}
		next.ServeHTTP(w, r)
	})
}

func parseAllowedOrigins(value string) []string {
	raw := strings.Split(value, ",")
	origins := make([]string, 0, len(raw))
	for _, item := range raw {
		trimmed := strings.TrimSpace(item)
		if trimmed != "" {
			origins = append(origins, trimmed)
		}
	}

	if len(origins) == 0 {
		return []string{
			"http://localhost:3000",
			"http://127.0.0.1:3000",
			"http://localhost:5173",
			"http://127.0.0.1:5173",
		}
	}

	return origins
}

func isAllowedOrigin(origin string, allowedOrigins []string) bool {
	for _, allowed := range allowedOrigins {
		if strings.EqualFold(strings.TrimSpace(origin), strings.TrimSpace(allowed)) {
			return true
		}
	}
	return false
}

func securityHeadersMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("X-Content-Type-Options", "nosniff")
		w.Header().Set("X-Frame-Options", "DENY")
		w.Header().Set("Referrer-Policy", "no-referrer")

		isProd := appEnv == "production" || cookieSecure == "true" || cookieSecure == "1"

		if isProd {
			// Production: strict CSP without 'unsafe-inline', allows 'unsafe-eval' for Monaco editor AMD loader
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-eval' https://accounts.google.com https://cdn.jsdelivr.net https://checkout.wompi.co; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://oauth2.googleapis.com https://accounts.google.com https://cdn.jsdelivr.net https://api.wompi.co; frame-src 'self' https://checkout.wompi.co; worker-src 'self' blob: https://cdn.jsdelivr.net")
			w.Header().Set("Strict-Transport-Security", "max-age=31536000; includeSubDomains")
		} else {
			// Development: allow 'unsafe-inline' and 'unsafe-eval' for Vite HMR and Monaco
			w.Header().Set("Content-Security-Policy", "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://accounts.google.com https://cdn.jsdelivr.net https://checkout.wompi.co; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' data: https:; connect-src 'self' https://oauth2.googleapis.com https://accounts.google.com https://cdn.jsdelivr.net https://api.wompi.co; frame-src 'self' https://checkout.wompi.co; worker-src 'self' blob: https://cdn.jsdelivr.net")
		}

		w.Header().Set("Permissions-Policy", "camera=(), microphone=(), geolocation=()")
		next.ServeHTTP(w, r)
	})
}

func extractAuthToken(r *http.Request) (string, bool) {
	authHeader := strings.TrimSpace(r.Header.Get("Authorization"))
	if authHeader != "" {
		parts := strings.SplitN(authHeader, " ", 2)
		if len(parts) == 2 && strings.EqualFold(parts[0], "Bearer") && strings.TrimSpace(parts[1]) != "" {
			return strings.TrimSpace(parts[1]), true
		}
	}

	if cookie, err := r.Cookie(sessionCookieName()); err == nil {
		if token := strings.TrimSpace(cookie.Value); token != "" {
			return token, true
		}
	}

	return "", false
}

func clientIP(r *http.Request) string {
	forwarded := strings.TrimSpace(r.Header.Get("X-Forwarded-For"))
	if forwarded != "" {
		parts := strings.Split(forwarded, ",")
		if len(parts) > 0 {
			return strings.TrimSpace(parts[0])
		}
	}
	realIP := strings.TrimSpace(r.Header.Get("X-Real-IP"))
	if realIP != "" {
		return realIP
	}
	host, _, err := net.SplitHostPort(strings.TrimSpace(r.RemoteAddr))
	if err == nil && host != "" {
		return host
	}
	return strings.TrimSpace(r.RemoteAddr)
}

// ETagMiddleware adds ETag support for GET requests to enable conditional
// caching at the client/browser level.
func ETagMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		if r.Method == http.MethodGet {
			w.Header().Set("Vary", "Accept-Encoding, If-None-Match")
		}
		next.ServeHTTP(w, r)
	})
}

// CSRFMiddleware implements the double-submit cookie pattern.
// It checks the X-CSRF-Token header against the csrf_token cookie
// for state-changing requests authenticated via session cookie.
func (h *Handler) CSRFMiddleware(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		// Safe methods are exempt from CSRF check
		if r.Method == http.MethodGet || r.Method == http.MethodHead || r.Method == http.MethodOptions {
			next.ServeHTTP(w, r)
			return
		}

		// If the request uses a Bearer token (not cookies), skip CSRF check.
		// Bearer token auth is not vulnerable to CSRF.
		if strings.HasPrefix(strings.TrimSpace(r.Header.Get("Authorization")), "Bearer ") {
			next.ServeHTTP(w, r)
			return
		}

		// Auth endpoints are always CSRF-exempt: they establish the session.
		if strings.HasPrefix(r.URL.Path, "/auth/login") ||
			strings.HasPrefix(r.URL.Path, "/auth/register") ||
			strings.HasPrefix(r.URL.Path, "/auth/google") ||
			strings.HasPrefix(r.URL.Path, "/auth/monitor/login") ||
			strings.HasPrefix(r.URL.Path, "/auth/forgot-password") ||
			strings.HasPrefix(r.URL.Path, "/auth/reset-password") {
			next.ServeHTTP(w, r)
			return
		}

		// If no auth cookie is present, this is an unauthenticated request.
		// Skip CSRF as there is no session to protect.
		if _, err := r.Cookie(sessionCookieName()); err != nil {
			next.ServeHTTP(w, r)
			return
		}

		// CSRF double-submit cookie check
		csrfCookie, err := r.Cookie(csrfCookieName())
		if err != nil {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "token csrf faltante"})
			return
		}

		csrfHeader := r.Header.Get("X-CSRF-Token")
		if csrfHeader == "" || csrfHeader != csrfCookie.Value {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "csrf token mismatch"})
			return
		}

		next.ServeHTTP(w, r)
	})
}
