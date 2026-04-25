package http

import (
	"encoding/json"
	"net/http"
	"sort"
	"strings"
	"sync"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"koko/api/internal/domain"
)

// --------------------------------------------------------------------------
// In-memory session store (no persistence layer needed until DB migration)
// --------------------------------------------------------------------------

var (
	sessionsMu sync.RWMutex
	sessions   = make(map[string]domain.MentoringSession)
)




// computeSessionStatus derives the session status from ScheduledAt + DurationMinutes.
func computeSessionStatus(s domain.MentoringSession) domain.SessionStatus {
	now := time.Now()
	end := s.ScheduledAt.Add(time.Duration(s.DurationMinutes) * time.Minute)
	switch {
	case now.Before(s.ScheduledAt):
		return domain.SessionStatusUpcoming
	case now.After(end):
		return domain.SessionStatusEnded
	default:
		return domain.SessionStatusLive
	}
}

// --------------------------------------------------------------------------
// Handlers
// --------------------------------------------------------------------------

// ListSessions godoc: GET /sessions — accessible by all authenticated users.
func (h *Handler) ListSessions(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	courseID := strings.TrimSpace(r.URL.Query().Get("courseId"))
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))

	sessionsMu.RLock()
	list := make([]domain.MentoringSession, 0, len(sessions))
	for _, s := range sessions {
		s.Status = computeSessionStatus(s)
		if courseID != "" && s.CourseID != courseID {
			continue
		}
		if statusFilter != "" && string(s.Status) != statusFilter {
			continue
		}
		list = append(list, s)
	}
	sessionsMu.RUnlock()

	sort.Slice(list, func(i, j int) bool {
		return list[i].ScheduledAt.Before(list[j].ScheduledAt)
	})

	writeJSON(w, http.StatusOK, list)
}

// GetSession godoc: GET /sessions/{id}
func (h *Handler) GetSession(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")
	sessionsMu.RLock()
	s, ok := sessions[id]
	sessionsMu.RUnlock()
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "session not found"})
		return
	}
	s.Status = computeSessionStatus(s)
	writeJSON(w, http.StatusOK, s)
}

// CreateSession godoc: POST /sessions — only monitors (instructor) and admins.
func (h *Handler) CreateSession(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		CourseID        string `json:"courseId"`
		Title           string `json:"title"`
		Description     string `json:"description"`
		Platform        string `json:"platform"`
		SessionURL      string `json:"sessionUrl"`
		ScheduledAt     string `json:"scheduledAt"` // RFC3339
		DurationMinutes int    `json:"durationMinutes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	title := strings.TrimSpace(req.Title)
	sessionURL := strings.TrimSpace(req.SessionURL)
	if title == "" || sessionURL == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "title and sessionUrl are required"})
		return
	}

	scheduledAt, err := time.Parse(time.RFC3339, strings.TrimSpace(req.ScheduledAt))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "scheduledAt must be RFC3339"})
		return
	}

	platform := domain.SessionPlatform(strings.ToLower(strings.TrimSpace(req.Platform)))
	switch platform {
	case domain.SessionPlatformMeet, domain.SessionPlatformTeams, domain.SessionPlatformSkype, domain.SessionPlatformZoom, domain.SessionPlatformOther:
	default:
		platform = domain.SessionPlatformOther
	}

	durationMinutes := req.DurationMinutes
	if durationMinutes <= 0 {
		durationMinutes = 60
	}

	now := time.Now()
	s := domain.MentoringSession{
		ID:              uuid.New().String(),
		MonitorID:       user.ID,
		MonitorName:     user.Name,
		MonitorUsername: user.Username,
		CourseID:        strings.TrimSpace(req.CourseID),
		Title:           title,
		Description:     strings.TrimSpace(req.Description),
		Platform:        platform,
		SessionURL:      sessionURL,
		ScheduledAt:     scheduledAt,
		DurationMinutes: durationMinutes,
		CreatedAt:       now,
		UpdatedAt:       now,
	}
	s.Status = computeSessionStatus(s)

	sessionsMu.Lock()
	sessions[s.ID] = s
	sessionsMu.Unlock()

	writeJSON(w, http.StatusCreated, s)
}

// UpdateSession godoc: PATCH /sessions/{id} — only the owning monitor or admins.
func (h *Handler) UpdateSession(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")

	sessionsMu.RLock()
	s, exists := sessions[id]
	sessionsMu.RUnlock()
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "session not found"})
		return
	}

	if user.Role != domain.RoleAdmin && s.MonitorID != user.ID {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "insufficient role"})
		return
	}

	var req struct {
		Title           *string `json:"title"`
		Description     *string `json:"description"`
		Platform        *string `json:"platform"`
		SessionURL      *string `json:"sessionUrl"`
		RecordingURL    *string `json:"recordingUrl"`
		ScheduledAt     *string `json:"scheduledAt"`
		DurationMinutes *int    `json:"durationMinutes"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if req.Title != nil {
		s.Title = strings.TrimSpace(*req.Title)
	}
	if req.Description != nil {
		s.Description = strings.TrimSpace(*req.Description)
	}
	if req.Platform != nil {
		p := domain.SessionPlatform(strings.ToLower(strings.TrimSpace(*req.Platform)))
		switch p {
		case domain.SessionPlatformMeet, domain.SessionPlatformTeams, domain.SessionPlatformSkype, domain.SessionPlatformZoom, domain.SessionPlatformOther:
			s.Platform = p
		default:
			s.Platform = domain.SessionPlatformOther
		}
	}
	if req.SessionURL != nil {
		s.SessionURL = strings.TrimSpace(*req.SessionURL)
	}
	if req.RecordingURL != nil {
		s.RecordingURL = strings.TrimSpace(*req.RecordingURL)
	}
	if req.ScheduledAt != nil {
		parsed, err := time.Parse(time.RFC3339, strings.TrimSpace(*req.ScheduledAt))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "scheduledAt must be RFC3339"})
			return
		}
		s.ScheduledAt = parsed
	}
	if req.DurationMinutes != nil && *req.DurationMinutes > 0 {
		s.DurationMinutes = *req.DurationMinutes
	}

	s.UpdatedAt = time.Now()
	s.Status = computeSessionStatus(s)

	sessionsMu.Lock()
	sessions[s.ID] = s
	sessionsMu.Unlock()

	writeJSON(w, http.StatusOK, s)
}

// DeleteSession godoc: DELETE /sessions/{id} — only the owning monitor or admins.
func (h *Handler) DeleteSession(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")

	sessionsMu.RLock()
	s, exists := sessions[id]
	sessionsMu.RUnlock()
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "session not found"})
		return
	}

	if user.Role != domain.RoleAdmin && s.MonitorID != user.ID {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "insufficient role"})
		return
	}

	sessionsMu.Lock()
	delete(sessions, id)
	sessionsMu.Unlock()

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}
