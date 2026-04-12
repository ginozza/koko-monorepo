package http

import (
	"encoding/json"
	"net/http"

	"github.com/go-chi/chi/v5"

	"bajonivel/executor/internal/queue"
)

type Handler struct {
	queue *queue.RedisQueue
}

func NewHandler(queue *queue.RedisQueue) *Handler {
	return &Handler{queue: queue}
}

func (h *Handler) Router() http.Handler {
	r := chi.NewRouter()
	r.Get("/health", h.Health)
	r.Post("/execute", h.EnqueueExecution)
	r.Get("/jobs/{id}", h.GetJob)
	return r
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "bajonivel-executor"})
}

func (h *Handler) EnqueueExecution(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Language       string `json:"language"`
		Code           string `json:"code"`
		Stdin          string `json:"stdin"`
		TimeoutSeconds int    `json:"timeoutSeconds"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if req.Language == "" || req.Code == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "language and code are required"})
		return
	}

	job := queue.Job{
		ID:             chi.URLParam(r, "id"),
		Language:       req.Language,
		Code:           req.Code,
		Stdin:          req.Stdin,
		TimeoutSeconds: req.TimeoutSeconds,
	}
	if job.ID == "" {
		job.ID = randomID()
	}

	if err := h.queue.Enqueue(r.Context(), job); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusAccepted, map[string]string{"jobId": job.ID, "status": "queued"})
}

func (h *Handler) GetJob(w http.ResponseWriter, r *http.Request) {
	jobID := chi.URLParam(r, "id")
	result, found, err := h.queue.GetResult(r.Context(), jobID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}
	if !found {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "job not found"})
		return
	}
	writeJSON(w, http.StatusOK, result)
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}
