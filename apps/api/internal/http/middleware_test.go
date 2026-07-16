package http

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"

	"koko/api/internal/domain"
)

// newMWFixture returns a fixture with access to the raw *Handler for middleware testing.
func newMWFixture() *testFixture {
	fx := newTestFixture()
	return fx
}

// --- RequireAuth ---

func TestRequireAuthNoToken(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/auth/me", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code != http.StatusUnauthorized {
		t.Errorf("expected 401, got %d", rr.Code)
	}
}

func TestRequireAuthInvalidToken(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/auth/me", nil)
	req.Header.Set("Authorization", "Bearer invalid.jwt.token")
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code != http.StatusUnauthorized {
		t.Errorf("expected 401 for invalid token, got %d", rr.Code)
	}
}

func TestRequireAuthValidToken(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "user@koko.dev", "user123")

	req := httptest.NewRequest("GET", "/auth/me", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusUnauthorized {
		t.Error("valid token should pass RequireAuth")
	}
}

// --- RequireRoles ---

func TestRequireRolesAdminAllowed(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	req := httptest.NewRequest("GET", "/admin/metrics", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden {
		t.Error("admin should be allowed")
	}
}

func TestRequireRolesUserBlocked(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "user@koko.dev", "user123")

	req := httptest.NewRequest("GET", "/admin/metrics", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code != http.StatusForbidden {
		t.Errorf("expected 403 for user accessing admin, got %d", rr.Code)
	}
}

func TestRequireRolesUnauthenticated(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/admin/metrics", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code != http.StatusUnauthorized {
		t.Errorf("expected 401, got %d", rr.Code)
	}
}

// --- RequirePlan ---

func TestRequirePlanAdminExempt(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	req := httptest.NewRequest("GET", "/courses", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden {
		t.Error("admin should be exempt from plan checks")
	}
}

func TestRequirePlanInstructorExempt(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")

	req := httptest.NewRequest("GET", "/courses", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden {
		t.Error("instructor should be exempt from plan checks")
	}
}

func TestRequirePlanActivePlanAllowed(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "user@koko.dev", "user123")

	req := httptest.NewRequest("GET", "/courses", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden {
		t.Error("user with active plan should be allowed")
	}
}

// --- CSRF ---

func TestCSRFSafeMethodsBypass(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/community/posts", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden {
		body := rr.Body.String()
		if contains(body, "csrf") {
			t.Error("GET requests should bypass CSRF")
		}
	}
}

func TestCSRFAuthEndpointsExempt(t *testing.T) {
	fx := newMWFixture()

	body := bytes.NewReader([]byte(`{"email":"test@koko.dev","password":"test"}`))
	req := httptest.NewRequest("POST", "/auth/login", body)
	req.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusForbidden && contains(rr.Body.String(), "csrf") {
		t.Error("auth endpoints should be CSRF-exempt")
	}
}

// --- CORS ---

func TestCORSOptionsPreflight(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("OPTIONS", "/courses", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	req.Header.Set("Access-Control-Request-Method", "GET")
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code != http.StatusNoContent {
		t.Errorf("expected 204 for OPTIONS preflight, got %d", rr.Code)
	}
	if rr.Header().Get("Access-Control-Allow-Origin") == "" {
		t.Error("expected CORS headers in preflight response")
	}
}

func TestCORSAllowedOrigin(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/api/health", nil)
	req.Header.Set("Origin", "http://localhost:3000")
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	origin := rr.Header().Get("Access-Control-Allow-Origin")
	if origin == "" {
		t.Error("expected Access-Control-Allow-Origin header")
	}
}

// --- Security Headers ---

func TestSecurityHeaders(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/api/health", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Header().Get("X-Content-Type-Options") != "nosniff" {
		t.Error("expected X-Content-Type-Options: nosniff")
	}
	if rr.Header().Get("X-Frame-Options") != "DENY" {
		t.Error("expected X-Frame-Options: DENY")
	}
	if rr.Header().Get("Referrer-Policy") != "no-referrer" {
		t.Error("expected Referrer-Policy: no-referrer")
	}
}

// --- Rate limiting smoke tests ---

func TestLoginRateLimitUnderLimit(t *testing.T) {
	fx := newMWFixture()

	body := bytes.NewReader([]byte(`{"email":"test@koko.dev","password":"test"}`))
	req := httptest.NewRequest("POST", "/auth/login", body)
	req.Header.Set("Content-Type", "application/json")
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusTooManyRequests {
		t.Error("first login attempt should not be rate limited")
	}
}

func TestCommunityRateLimitUnderLimit(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/api/community/posts", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	if rr.Code == http.StatusTooManyRequests {
		t.Error("first community request should not be rate limited")
	}
}

// --- extractAuthToken ---

func TestExtractAuthTokenBearer(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("Authorization", "Bearer my-token-123")

	token, ok := extractAuthToken(req)
	if !ok {
		t.Fatal("expected token to be extracted")
	}
	if token != "my-token-123" {
		t.Errorf("expected 'my-token-123', got %q", token)
	}
}

func TestExtractAuthTokenNoHeader(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)

	_, ok := extractAuthToken(req)
	if ok {
		t.Error("expected no token when header missing")
	}
}

func TestExtractAuthTokenMalformed(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("Authorization", "malformed")

	_, ok := extractAuthToken(req)
	if ok {
		t.Error("expected no token for malformed header")
	}
}

func TestExtractAuthTokenEmptyBearer(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("Authorization", "Bearer ")

	_, ok := extractAuthToken(req)
	if ok {
		t.Error("expected no token for empty Bearer")
	}
}

func TestExtractAuthTokenFromCookie(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.AddCookie(&http.Cookie{Name: "bn_session", Value: "cookie-token"})

	token, ok := extractAuthToken(req)
	if !ok {
		t.Fatal("expected token from cookie")
	}
	if token != "cookie-token" {
		t.Errorf("expected 'cookie-token', got %q", token)
	}
}

func TestExtractAuthTokenBearerPreferred(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("Authorization", "Bearer header-token")
	req.AddCookie(&http.Cookie{Name: "bn_session", Value: "cookie-token"})

	token, ok := extractAuthToken(req)
	if !ok {
		t.Fatal("expected token")
	}
	if token != "header-token" {
		t.Errorf("Bearer header should take precedence, got %q", token)
	}
}

// --- clientIP ---

func TestClientIPXForwardedFor(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("X-Forwarded-For", "10.0.0.1, 10.0.0.2")

	ip := clientIP(req)
	if ip != "10.0.0.1" {
		t.Errorf("expected first IP in X-Forwarded-For, got %q", ip)
	}
}

func TestClientIPXRealIP(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.Header.Set("X-Real-IP", "10.0.0.5")

	ip := clientIP(req)
	if ip != "10.0.0.5" {
		t.Errorf("expected X-Real-IP value, got %q", ip)
	}
}

func TestClientIPFallback(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	req.RemoteAddr = "127.0.0.1:54321"

	ip := clientIP(req)
	if ip != "127.0.0.1" {
		t.Errorf("expected 127.0.0.1 from RemoteAddr, got %q", ip)
	}
}

// --- parseAllowedOrigins ---

func TestParseAllowedOrigins(t *testing.T) {
	origins := parseAllowedOrigins("http://a.com, http://b.com")
	if len(origins) != 2 {
		t.Errorf("expected 2 origins, got %d", len(origins))
	}
	if origins[0] != "http://a.com" || origins[1] != "http://b.com" {
		t.Errorf("unexpected origins: %v", origins)
	}
}

func TestParseAllowedOriginsEmpty(t *testing.T) {
	origins := parseAllowedOrigins("")
	if len(origins) == 0 {
		t.Error("should return defaults when empty")
	}
}

// --- isAllowedOrigin ---

func TestIsAllowedOriginMatch(t *testing.T) {
	allowed := []string{"http://localhost:3000", "http://example.com"}
	if !isAllowedOrigin("http://localhost:3000", allowed) {
		t.Error("expected match")
	}
}

func TestIsAllowedOriginNoMatch(t *testing.T) {
	allowed := []string{"http://localhost:3000"}
	if isAllowedOrigin("http://evil.com", allowed) {
		t.Error("expected no match")
	}
}

// --- session/csrf cookie names ---

func TestSessionCookieNameDefault(t *testing.T) {
	name := sessionCookieName()
	// In dev/test, returns bn_session
	if name == "" {
		t.Error("session cookie name should not be empty")
	}
}

func TestCSRFCookieNameDefault(t *testing.T) {
	name := csrfCookieName()
	if name == "" {
		t.Error("csrf cookie name should not be empty")
	}
}

// --- currentUser ---

func TestCurrentUserNoUser(t *testing.T) {
	req := httptest.NewRequest("GET", "/test", nil)
	_, ok := currentUser(req)
	if ok {
		t.Error("expected no user in empty context")
	}
}

func TestCurrentUserWithUser(t *testing.T) {
	fx := newMWFixture()
	token := authHeader(t, fx.service, "user@koko.dev", "user123")

	req := httptest.NewRequest("GET", "/auth/me", nil)
	req.Header.Set("Authorization", token)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	// If auth passed (not 401), RequireAuth set the user in context successfully
	if rr.Code == http.StatusUnauthorized {
		t.Error("auth should pass, indicating user was set in context")
	}
}

// --- ETagMiddleware ---

func TestETagMiddlewareSetsVary(t *testing.T) {
	fx := newMWFixture()

	req := httptest.NewRequest("GET", "/api/health", nil)
	rr := httptest.NewRecorder()
	fx.router.ServeHTTP(rr, req)

	vary := rr.Header().Get("Vary")
	if vary == "" {
		t.Error("expected Vary header for GET requests")
	}
}

// --- Other helpers ---

func contains(s, substr string) bool {
	for i := 0; i <= len(s)-len(substr); i++ {
		if s[i:i+len(substr)] == substr {
			return true
		}
	}
	return false
}

// unused import guard
var _ = domain.User{}
var _ = bytes.NewReader
