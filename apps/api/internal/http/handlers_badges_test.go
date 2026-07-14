package http

import (
	"encoding/json"
	"net/http"
	"testing"

	"koko/api/internal/domain"
)

func TestListUserBadges(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	// List badges for a user with no completions
	resp := performRequest(fx.router, http.MethodGet, "/profiles/pinguinodinamico/badges", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}

	var badges []domain.BadgeAssertion
	if err := json.NewDecoder(resp.Body).Decode(&badges); err != nil {
		t.Fatalf("failed to decode: %v", err)
	}
}
