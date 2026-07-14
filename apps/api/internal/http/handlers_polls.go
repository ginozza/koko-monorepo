package http

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"
)

type createPollRequest struct {
	Dates []string `json:"dates"`
}

type voteRequest struct {
	OptionID string `json:"optionId"`
}

type resolvePollRequest struct {
	WinningOptionID string `json:"winningOptionId"`
}

// CreatePoll godoc: POST /sessions/{sessionId}/poll
func (h *Handler) CreatePoll(w http.ResponseWriter, r *http.Request) {
	actor, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	sessionID := chi.URLParam(r, "sessionId")
	if sessionID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "sessionId es requerido"})
		return
	}

	var req createPollRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "payload inválido"})
		return
	}

	if len(req.Dates) != 3 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "se requieren exactamente 3 fechas propuestas"})
		return
	}

	var dates []time.Time
	for _, d := range req.Dates {
		t, err := time.Parse(time.RFC3339, d)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "formato de fecha inválido: " + d})
			return
		}
		dates = append(dates, t)
	}

	poll, err := h.service.CreateSessionPoll(actor, sessionID, dates)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, poll)
}

// GetPoll godoc: GET /sessions/{sessionId}/poll
func (h *Handler) GetPoll(w http.ResponseWriter, r *http.Request) {
	actor, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	sessionID := chi.URLParam(r, "sessionId")
	if sessionID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "sessionId es requerido"})
		return
	}

	poll, err := h.service.GetSessionPoll(actor, sessionID)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, poll)
}

// CastVote godoc: POST /sessions/{sessionId}/poll/vote
func (h *Handler) CastVote(w http.ResponseWriter, r *http.Request) {
	actor, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	sessionID := chi.URLParam(r, "sessionId")
	if sessionID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "sessionId es requerido"})
		return
	}

	var req voteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "payload inválido"})
		return
	}

	if req.OptionID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "optionId es requerido"})
		return
	}

	if err := h.service.CastPollVote(actor, sessionID, req.OptionID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Voto registrado exitosamente"})
}

// ResolvePoll godoc: PATCH /sessions/{sessionId}/poll/resolve
func (h *Handler) ResolvePoll(w http.ResponseWriter, r *http.Request) {
	actor, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	sessionID := chi.URLParam(r, "sessionId")
	if sessionID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "sessionId es requerido"})
		return
	}

	var req resolvePollRequest
	json.NewDecoder(r.Body).Decode(&req) // optional, ignore decode errors

	selectedDate, err := h.service.ResolveSessionPoll(actor, sessionID, req.WinningOptionID)
	if err != nil {
		writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"message":      "Encuesta resuelta. La sesión se agendó para la fecha seleccionada.",
		"selectedDate": selectedDate.Format(time.RFC3339),
	})
}
