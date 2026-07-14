package http

import (
	"encoding/json"
	"net/http"
	"strings"
	"testing"
	"time"

	"koko/api/internal/domain"
)

func seedSessionForPolls(fx *testFixture) {
	fx.service.UpsertSession(domain.User{ID: "u-admin", Role: domain.RoleAdmin}, domain.MentoringSession{
		ID:              "session-pollable",
		Title:           "Sesión con encuesta",
		MonitorID:       "u-instructor",
		MonitorName:     "Instructor",
		MonitorUsername: "instructor",
		Status:          domain.SessionStatusUpcoming,
		ScheduledAt:     time.Now().Add(48 * time.Hour),
		DurationMinutes: 90,
		MaxAttendees:    20,
	})
}

func TestCreatePollAsMonitor(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")

	now := time.Now().Add(24 * time.Hour)
	dates := []string{
		now.Format(time.RFC3339),
		now.Add(24 * time.Hour).Format(time.RFC3339),
		now.Add(48 * time.Hour).Format(time.RFC3339),
	}
	body, _ := json.Marshal(map[string]any{"dates": dates})

	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)
	if resp.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", resp.Code, resp.Body.String())
	}

	var poll domain.SessionPollWithOptions
	if err := json.NewDecoder(resp.Body).Decode(&poll); err != nil {
		t.Fatalf("failed to decode poll: %v", err)
	}
	if len(poll.Options) != 3 {
		t.Fatalf("expected 3 options, got %d", len(poll.Options))
	}
	if poll.Status != domain.PollStatusOpen {
		t.Fatalf("expected open status, got %s", poll.Status)
	}
}

func TestCreatePollAsRegularUserReturns403(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	now := time.Now().Add(24 * time.Hour)
	dates := []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}
	body, _ := json.Marshal(map[string]any{"dates": dates})

	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)
	if resp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for regular user, got %d", resp.Code)
	}
}

func TestCreatePollWithWrongDateCount(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")

	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339)}})

	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for 2 dates, got %d", resp.Code)
	}
}

func TestVoteAsProUser(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)

	// Create poll as instructor
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}})
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)

	var poll domain.SessionPollWithOptions
	json.NewDecoder(resp.Body).Decode(&poll)
	optionID := poll.Options[0].OptionID

	// Vote as Pro user (weight=1)
	proAuth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	voteBody, _ := json.Marshal(map[string]string{"optionId": optionID})
	voteResp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", proAuth, voteBody)
	if voteResp.Code != http.StatusOK {
		t.Fatalf("expected 200 for pro vote, got %d: %s", voteResp.Code, voteResp.Body.String())
	}

	// Verify vote counted
	getResp := performRequest(fx.router, http.MethodGet, "/sessions/session-pollable/poll", proAuth, nil)
	var getPoll domain.SessionPollWithOptions
	json.NewDecoder(getResp.Body).Decode(&getPoll)
	if getPoll.TotalVotes != 1 {
		t.Fatalf("expected 1 vote, got %d", getPoll.TotalVotes)
	}
}

func TestVoteAsPlusUserHasDoubleWeight(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)

	// Create poll
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}})
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)

	var poll domain.SessionPollWithOptions
	json.NewDecoder(resp.Body).Decode(&poll)
	optionID := poll.Options[0].OptionID

	// Vote as Plus user
	plusAuth := authHeader(t, fx.service, "plus@koko.dev", "plus123")
	voteBody, _ := json.Marshal(map[string]string{"optionId": optionID})
	performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", plusAuth, voteBody)

	// Verify weighted sum is 2
	getResp := performRequest(fx.router, http.MethodGet, "/sessions/session-pollable/poll", plusAuth, nil)
	var getPoll domain.SessionPollWithOptions
	json.NewDecoder(getResp.Body).Decode(&getPoll)
	if getPoll.Options[0].WeightedSum != 2 {
		t.Fatalf("expected weighted sum 2 for plus vote, got %d", getPoll.Options[0].WeightedSum)
	}
}

func TestVoteAsBaseUserReturnsError(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)

	// Create poll
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}})
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)

	var poll domain.SessionPollWithOptions
	json.NewDecoder(resp.Body).Decode(&poll)

	// Vote as Base user
	baseAuth := authHeader(t, fx.service, "user@koko.dev", "user123")
	voteBody, _ := json.Marshal(map[string]string{"optionId": poll.Options[0].OptionID})
	voteResp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", baseAuth, voteBody)
	if voteResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for base vote, got %d", voteResp.Code)
	}
	if !strings.Contains(voteResp.Body.String(), "Base") {
		t.Fatalf("expected error mentioning Base plan, got %s", voteResp.Body.String())
	}
}

func TestResolvePollWithQuorum(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)

	// Create poll
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}})
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)

	var poll domain.SessionPollWithOptions
	json.NewDecoder(resp.Body).Decode(&poll)
	optionID := poll.Options[0].OptionID

	// 3 users vote (Pro=1, Plus=2, Base=can't)
	performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", authHeader(t, fx.service, "guided@koko.dev", "guided123"), mustMarshal(map[string]string{"optionId": optionID}))
	performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", authHeader(t, fx.service, "plus@koko.dev", "plus123"), mustMarshal(map[string]string{"optionId": optionID}))
	performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll/vote", authHeader(t, fx.service, "juansimancas007@koko.dev", "juan123"), mustMarshal(map[string]string{"optionId": optionID})) // juan is Base - will fail. So only 2 votes

	// Only 2 votes (Pro=1, Plus=2), quorum needs 3 — should fail
	resolveResp := performRequest(fx.router, http.MethodPatch, "/sessions/session-pollable/poll/resolve", auth, []byte(`{}`))
	if resolveResp.Code != http.StatusConflict {
		t.Fatalf("expected conflict when quorum not met, got %d", resolveResp.Code)
	}
	if !strings.Contains(resolveResp.Body.String(), "3 votos") {
		t.Fatalf("expected quorum error, got %s", resolveResp.Body.String())
	}
}

func TestGetPollForSession(t *testing.T) {
	fx := newTestFixture()
	seedSessionForPolls(fx)

	// Create poll
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(24 * time.Hour)
	body, _ := json.Marshal(map[string]any{"dates": []string{now.Format(time.RFC3339), now.Add(24 * time.Hour).Format(time.RFC3339), now.Add(48 * time.Hour).Format(time.RFC3339)}})
	performRequest(fx.router, http.MethodPost, "/sessions/session-pollable/poll", auth, body)

	// Get poll as any authenticated user
	userAuth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/sessions/session-pollable/poll", userAuth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetPollNotFound(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodGet, "/sessions/nonexistent/poll", auth, nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404 for non-existent poll, got %d", resp.Code)
	}
}

func mustMarshal(v any) []byte {
	b, err := json.Marshal(v)
	if err != nil {
		panic(err)
	}
	return b
}
