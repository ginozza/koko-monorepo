package http

import (
	"encoding/json"
	"fmt"
	"net/http"
	"sort"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"

	"koko/api/internal/domain"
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
	list := h.service.ListSessions(courseID, statusFilter)
	sort.Slice(list, func(i, j int) bool {
		return list[i].ScheduledAt.Before(list[j].ScheduledAt)
	})

	writeJSON(w, http.StatusOK, list)
}

// ListPublicSessions godoc: GET /public/sessions — marketing-safe list (no sessionUrl).
func (h *Handler) ListPublicSessions(w http.ResponseWriter, r *http.Request) {
	courseID := strings.TrimSpace(r.URL.Query().Get("courseId"))
	statusFilter := strings.TrimSpace(r.URL.Query().Get("status"))

	type publicSession struct {
		ID              string               `json:"id"`
		MonitorID       string               `json:"monitorId"`
		MonitorName     string               `json:"monitorName"`
		MonitorUsername string               `json:"monitorUsername"`
		CourseID        string               `json:"courseId,omitempty"`
		CourseIDs       []string             `json:"courseIds,omitempty"`
		Title           string               `json:"title"`
		Description     string               `json:"description"`
		Platform        domain.SessionPlatform `json:"platform"`
		ScheduledAt     time.Time            `json:"scheduledAt"`
		DurationMinutes int                  `json:"durationMinutes"`
		Status          domain.SessionStatus `json:"status"`
		CreatedAt       time.Time            `json:"createdAt"`
		UpdatedAt       time.Time            `json:"updatedAt"`
	}

	list := make([]publicSession, 0)
	for _, s := range h.service.ListSessions(courseID, statusFilter) {
		s.Status = computeSessionStatus(s)
		if courseID != "" && s.CourseID != courseID {
			matched := false
			for _, sessionCourseID := range s.CourseIDs {
				if sessionCourseID == courseID {
					matched = true
					break
				}
			}
			if !matched {
				continue
			}
		}
		if statusFilter != "" && string(s.Status) != statusFilter {
			continue
		}
		list = append(list, publicSession{
			ID:              s.ID,
			MonitorID:       s.MonitorID,
			MonitorName:     s.MonitorName,
			MonitorUsername: s.MonitorUsername,
			CourseID:        s.CourseID,
			CourseIDs:       s.CourseIDs,
			Title:           s.Title,
			Description:     s.Description,
			Platform:        s.Platform,
			ScheduledAt:     s.ScheduledAt,
			DurationMinutes: s.DurationMinutes,
			Status:          s.Status,
			CreatedAt:       s.CreatedAt,
			UpdatedAt:       s.UpdatedAt,
		})
	}
	sort.Slice(list, func(i, j int) bool {
		return list[i].ScheduledAt.Before(list[j].ScheduledAt)
	})

	writeJSONCached(w, http.StatusOK, list, 120)
}

// GetSession godoc: GET /sessions/{id}
func (h *Handler) GetSession(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")
	s, ok := h.service.GetSession(id)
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
		CourseID        string   `json:"courseId"`
		CourseIDs       []string `json:"courseIds"`
		Title           string `json:"title"`
		Description     string `json:"description"`
		Platform        string `json:"platform"`
		SessionURL      string `json:"sessionUrl"`
		ScheduledAt     string `json:"scheduledAt"` // RFC3339
		DurationMinutes int    `json:"durationMinutes"`
		PricePerSeat    int    `json:"pricePerSeat"`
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

	s := domain.MentoringSession{
		ID:              uuid.New().String(),
		MonitorID:       user.ID,
		MonitorName:     user.Name,
		MonitorUsername: user.Username,
		CourseID:        strings.TrimSpace(req.CourseID),
		CourseIDs:       normalizeSessionCourseIDs(req.CourseID, req.CourseIDs),
		Title:           title,
		Description:     strings.TrimSpace(req.Description),
		Platform:        platform,
		SessionURL:      sessionURL,
		ScheduledAt:     scheduledAt,
		DurationMinutes: durationMinutes,
		PricePerSeat:    req.PricePerSeat,
		CreatedAt:       time.Now(),
		UpdatedAt:       time.Now(),
	}
	if len(s.CourseIDs) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "courseIds is required"})
		return
	}
	s.CourseID = s.CourseIDs[0]
	s.Status = computeSessionStatus(s)
	created, err := h.service.UpsertSession(user, s)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, created)
}

// UpdateSession godoc: PATCH /sessions/{id} — only the owning monitor or admins.
func (h *Handler) UpdateSession(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")

	s, exists := h.service.GetSession(id)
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
		CourseID        *string `json:"courseId"`
		CourseIDs       *[]string `json:"courseIds"`
		Platform        *string `json:"platform"`
		SessionURL      *string `json:"sessionUrl"`
		RecordingURL    *string `json:"recordingUrl"`
		ScheduledAt     *string `json:"scheduledAt"`
		DurationMinutes *int    `json:"durationMinutes"`
		PricePerSeat    *int    `json:"pricePerSeat"`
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
	if req.CourseID != nil {
		s.CourseID = strings.TrimSpace(*req.CourseID)
	}
	if req.CourseIDs != nil || req.CourseID != nil {
		var next []string
		if req.CourseIDs != nil {
			next = *req.CourseIDs
		}
		fallback := s.CourseID
		if req.CourseID != nil {
			fallback = strings.TrimSpace(*req.CourseID)
		}
		s.CourseIDs = normalizeSessionCourseIDs(fallback, next)
		if len(s.CourseIDs) > 0 {
			s.CourseID = s.CourseIDs[0]
		}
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
	if req.PricePerSeat != nil {
		s.PricePerSeat = *req.PricePerSeat
	}

	s.UpdatedAt = time.Now()
	s.Status = computeSessionStatus(s)

	updated, err := h.service.UpsertSession(user, s)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

// DeleteSession godoc: DELETE /sessions/{id} — only the owning monitor or admins.
func (h *Handler) DeleteSession(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	id := chi.URLParam(r, "id")

	s, exists := h.service.GetSession(id)
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "session not found"})
		return
	}

	if user.Role != domain.RoleAdmin && s.MonitorID != user.ID {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "insufficient role"})
		return
	}

	if err := h.service.DeleteSession(user, id); err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "not found") {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusForbidden, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

// AdminSendMentoringReminders triggers reminder emails for sessions starting within the next hour.
func (h *Handler) AdminSendMentoringReminders(w http.ResponseWriter, r *http.Request) {
	sent := h.service.SendMentoringReminders()
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"sent": sent,
		"message": fmt.Sprintf("Se enviaron %d recordatorios.", sent),
	})
}

func normalizeSessionCourseIDs(primary string, many []string) []string {
	result := make([]string, 0, len(many)+1)
	seen := map[string]bool{}
	add := func(value string) {
		cleaned := strings.TrimSpace(value)
		if cleaned == "" || seen[cleaned] {
			return
		}
		seen[cleaned] = true
		result = append(result, cleaned)
	}
	add(primary)
	for _, item := range many {
		add(item)
	}
	return result
}
