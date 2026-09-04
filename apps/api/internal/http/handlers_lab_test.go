package http

import (
	"encoding/json"
	"net/http"
	"net/http/httptest"
	"testing"
	"time"

	"koko/api/internal/domain"
	"koko/api/internal/nvidia"
)

func TestLabUnlockStatusProDailyLimitUsesBogotaDay(t *testing.T) {
	bogota, err := time.LoadLocation("America/Bogota")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.August, 24, 18, 0, 0, 0, bogota)
	dayStart := time.Date(2026, time.August, 24, 0, 0, 0, 0, bogota)
	unlocks := make([]domain.UserLabUnlock, 0, labProDailyUnlockLimit+1)
	for i := 0; i < labProDailyUnlockLimit; i++ {
		unlocks = append(unlocks, domain.UserLabUnlock{UnlockedAt: dayStart.Add(time.Duration(i+1) * time.Hour)})
	}
	unlocks = append(unlocks, domain.UserLabUnlock{UnlockedAt: dayStart.Add(-time.Hour)})

	status := labUnlockStatus(domain.PlanPro, unlocks, now)
	if status.canUnlock {
		t.Fatal("expected Pro plan to be blocked after 10 same-day unlocks")
	}
	if status.dailyLimit == nil || *status.dailyLimit != labProDailyUnlockLimit {
		t.Fatalf("expected daily limit %d, got %#v", labProDailyUnlockLimit, status.dailyLimit)
	}
	if status.unlocksRemaining == nil || *status.unlocksRemaining != 0 {
		t.Fatalf("expected zero remaining unlocks, got %#v", status.unlocksRemaining)
	}
	if status.nextUnlock == nil || !status.nextUnlock.Equal(dayStart.AddDate(0, 0, 1)) {
		t.Fatalf("expected next unlock at next Bogota midnight, got %#v", status.nextUnlock)
	}
}

func TestLabUnlockStatusPlusIsUnlimited(t *testing.T) {
	now := time.Date(2026, time.August, 24, 18, 0, 0, 0, time.UTC)
	unlocks := make([]domain.UserLabUnlock, labProDailyUnlockLimit+5)
	for i := range unlocks {
		unlocks[i] = domain.UserLabUnlock{UnlockedAt: now.Add(-time.Duration(i) * time.Hour)}
	}

	status := labUnlockStatus(domain.PlanPlus, unlocks, now)
	if !status.canUnlock {
		t.Fatal("expected Plus plan to remain unlimited")
	}
	if status.dailyLimit != nil || status.unlocksRemaining != nil || status.nextUnlock != nil {
		t.Fatalf("expected no quota metadata for Plus, got %#v", status)
	}
}

func TestGetLabHint_Unauthorized(t *testing.T) {
	fixture := newTestFixture()
	rr := performRequest(fixture.router, http.MethodPost, "/lab/hint/parcial-1", "", []byte(`{"code":"test"}`))
	if rr.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d: %s", rr.Code, rr.Body.String())
	}
}

func TestGetLabHint_Forbidden_NotUnlocked(t *testing.T) {
	fixture := newTestFixture()
	auth := authHeader(t, fixture.service, "user@koko.dev", "user123")

	sampleChallenge := domain.LabChallenge{
		ID:         "parcial-test-1",
		Title:      "Invertir Cadena",
		Topic:      "c_fundamentals",
		Difficulty: "easy",
		Prompt:     "Invierte una cadena de caracteres in-place en C.",
	}
	_ = fixture.service.SaveLabCatalog([]domain.LabChallenge{sampleChallenge})

	rr := performRequest(fixture.router, http.MethodPost, "/lab/hint/parcial-test-1", auth, []byte(`{"code":"void test(){}"}`))
	if rr.Code != http.StatusForbidden {
		t.Fatalf("expected 403 Forbidden, got %d: %s", rr.Code, rr.Body.String())
	}
}

func TestGetLabHint_NotFound(t *testing.T) {
	fixture := newTestFixture()
	auth := authHeader(t, fixture.service, "user@koko.dev", "user123")

	// Unlock a nonexistent challenge
	_ = fixture.service.SaveUserLabUnlock(domain.UserLabUnlock{
		UserID:      "u-base",
		ChallengeID: "nonexistent-challenge-id",
		UnlockedAt:  time.Now(),
	})

	rr := performRequest(fixture.router, http.MethodPost, "/lab/hint/nonexistent-challenge-id", auth, []byte(`{"code":"void test(){}"}`))
	if rr.Code != http.StatusNotFound {
		t.Fatalf("expected 404 NotFound, got %d: %s", rr.Code, rr.Body.String())
	}
}

func TestGetLabHint_SuccessAndCooldown(t *testing.T) {
	fixture := newTestFixture()
	auth := authHeader(t, fixture.service, "user@koko.dev", "user123")

	mockNvidia := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		w.Write([]byte(`{
			"choices": [
				{
					"message": {
						"content": "Pista: Revisa la condición de parada del ciclo para no duplicar operaciones."
					}
				}
			]
		}`))
	}))
	defer mockNvidia.Close()

	client := nvidia.NewClient("test-key", "test-model", mockNvidia.URL)
	fixture.service.SetNvidiaClient(client)

	sampleChallenge := domain.LabChallenge{
		ID:         "parcial-test-1",
		Title:      "Invertir Cadena",
		Topic:      "c_fundamentals",
		Difficulty: "easy",
		Prompt:     "Invierte una cadena de caracteres in-place en C.",
	}
	_ = fixture.service.SaveLabCatalog([]domain.LabChallenge{sampleChallenge})

	// Unlock challenge
	err := fixture.service.SaveUserLabUnlock(domain.UserLabUnlock{
		UserID:      "u-base",
		ChallengeID: "parcial-test-1",
		UnlockedAt:  time.Now(),
	})
	if err != nil {
		t.Fatalf("failed to unlock challenge: %v", err)
	}

	// 1. First call should succeed
	rr := performRequest(fixture.router, http.MethodPost, "/lab/hint/parcial-test-1", auth, []byte(`{"code":"int main(){ return 0; }","last_output":"test error"}`))
	if rr.Code != http.StatusOK {
		t.Fatalf("expected 200 OK, got %d: %s", rr.Code, rr.Body.String())
	}

	var resp struct {
		Hint string `json:"hint"`
	}
	if err := json.NewDecoder(rr.Body).Decode(&resp); err != nil {
		t.Fatalf("failed to decode response: %v", err)
	}
	if resp.Hint != "Revisa la condición de parada del ciclo para no duplicar operaciones." {
		t.Errorf("unexpected cleaned hint: %q", resp.Hint)
	}

	// 2. Immediate second call should trigger cooldown (429 Too Many Requests)
	rrCooldown := performRequest(fixture.router, http.MethodPost, "/lab/hint/parcial-test-1", auth, []byte(`{"code":"int main(){ return 1; }"}`))
	if rrCooldown.Code != http.StatusTooManyRequests {
		t.Fatalf("expected 429 Too Many Requests on immediate second call, got %d: %s", rrCooldown.Code, rrCooldown.Body.String())
	}
}

