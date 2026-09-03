package http

import (
	"encoding/json"
	"io"
	"net/http"
	"strings"

	"github.com/go-chi/chi/v5"

	"koko/executor/internal/queue"
)

type Handler struct {
	queue             *queue.RedisQueue
	maxTimeoutSeconds int
	maxCodeBytes      int
	maxStdinBytes     int
	maxQueueDepth     int64
}

func NewHandler(q *queue.RedisQueue, maxTimeoutSeconds, maxCodeBytes, maxStdinBytes int, maxQueueDepth int64) *Handler {
	if maxTimeoutSeconds <= 0 {
		maxTimeoutSeconds = 25
	}
	if maxCodeBytes <= 0 {
		maxCodeBytes = 200_000
	}
	if maxStdinBytes <= 0 {
		maxStdinBytes = 64_000
	}
	if maxQueueDepth <= 0 {
		maxQueueDepth = 200
	}

	return &Handler{
		queue:             q,
		maxTimeoutSeconds: maxTimeoutSeconds,
		maxCodeBytes:      maxCodeBytes,
		maxStdinBytes:     maxStdinBytes,
		maxQueueDepth:     maxQueueDepth,
	}
}

func (h *Handler) Router() http.Handler {
	r := chi.NewRouter()
	r.Get("/health", h.Health)
	r.Post("/execute", h.EnqueueExecution)
	r.Get("/jobs/{id}", h.GetJob)
	return r
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "koko-executor"})
}

func (h *Handler) EnqueueExecution(w http.ResponseWriter, r *http.Request) {
	currentDepth, err := h.queue.QueueLength(r.Context())
	if err == nil && currentDepth >= h.maxQueueDepth {
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "execution queue is full"})
		return
	}

	bodyLimit := int64(h.maxCodeBytes + h.maxStdinBytes + 8_192)
	r.Body = http.MaxBytesReader(w, r.Body, bodyLimit)

	var req struct {
		Language         string   `json:"language"`
		RuntimeProfile   string   `json:"runtimeProfile,omitempty"`
		Libraries        []string `json:"libraries,omitempty"`
		Code             string   `json:"code"`
		Stdin            string   `json:"stdin"`
		TimeoutSeconds   int      `json:"timeoutSeconds"`
		ValidationScript string   `json:"validationScript,omitempty"`
	}
	decoder := json.NewDecoder(r.Body)
	if err := decoder.Decode(&req); err != nil {
		if err == io.EOF {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "empty payload"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	if decoder.More() {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	language := strings.ToLower(strings.TrimSpace(req.Language))
	if !isSupportedLanguage(language) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "unsupported language"})
		return
	}
	runtimeProfile := normalizeRuntimeProfile(req.RuntimeProfile)
	if runtimeProfile == "" {
		runtimeProfile = defaultRuntimeProfileForLanguage(language)
	}

	code := strings.TrimSpace(req.Code)
	if code == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "language and code are required"})
		return
	}
	if len(code) > h.maxCodeBytes {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "code exceeds max size"})
		return
	}

	stdin := req.Stdin
	if len(stdin) > h.maxStdinBytes {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "stdin exceeds max size"})
		return
	}

	timeout := req.TimeoutSeconds
	if timeout <= 0 {
		timeout = h.maxTimeoutSeconds
	}
	if timeout > h.maxTimeoutSeconds {
		timeout = h.maxTimeoutSeconds
	}

	job := queue.Job{
		ID:               randomID(),
		Language:         language,
		RuntimeProfile:   runtimeProfile,
		Libraries:        req.Libraries,
		Code:             code,
		Stdin:            stdin,
		TimeoutSeconds:   timeout,
		ValidationScript: req.ValidationScript,
	}

	if err := h.queue.Enqueue(r.Context(), job); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusAccepted, map[string]string{"jobId": job.ID, "status": "queued"})
}

func isSupportedLanguage(language string) bool {
	switch language {
	case "python", "c", "cpp", "c++", "rust":
		return true
	default:
		return false
	}
}

func normalizeRuntimeProfile(value string) string {
	switch strings.ToLower(strings.TrimSpace(value)) {
	case "minimal", "posix", "libs", "posix-libs":
		return strings.ToLower(strings.TrimSpace(value))
	default:
		return ""
	}
}

func defaultRuntimeProfileForLanguage(language string) string {
	switch language {
	case "python":
		return "minimal"
	case "c":
		return "posix"
	case "cpp", "c++", "rust":
		return "posix-libs"
	default:
		return "minimal"
	}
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
