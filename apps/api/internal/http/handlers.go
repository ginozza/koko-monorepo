package http

import (
	"encoding/json"
	"net/http"
	"time"

	"github.com/go-chi/chi/v5"

	"bajonivel/api/internal/domain"
	"bajonivel/api/internal/usecase"
)

type Handler struct {
	service *usecase.PlatformService
}

func NewHandler(service *usecase.PlatformService) *Handler {
	return &Handler{service: service}
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "bajonivel-api"})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	token, user, err := h.service.Login(req.Email, req.Password)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{"token": token, "user": user})
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (h *Handler) ListLearningPaths(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListLearningPaths())
}

func (h *Handler) GetLearningPath(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetLearningPath(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "learning path not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ListGuidedCourses(w http.ResponseWriter, r *http.Request) {
	plan := domain.PlanBase
	if user, ok := h.OptionalAuth(r); ok {
		plan = user.Plan
	}
	writeJSON(w, http.StatusOK, h.service.ListGuidedCourses(plan))
}

func (h *Handler) GetGuidedCourse(w http.ResponseWriter, r *http.Request) {
	plan := domain.PlanBase
	if user, ok := h.OptionalAuth(r); ok {
		plan = user.Plan
	}
	item, ok := h.service.GetGuidedCourse(chi.URLParam(r, "id"), plan)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "guided course not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetModule(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetModule(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "module not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetLesson(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetLesson(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "lesson not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetContent(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetContent(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "content not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetProgressMe(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, h.service.GetProgress(user.ID))
}

func (h *Handler) SubmitContent(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req usecase.ExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	report, err := h.service.SubmitContent(user.ID, chi.URLParam(r, "id"), req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, report)
}

func (h *Handler) ListPosts(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListPosts(false))
}

func (h *Handler) CreatePost(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Title string `json:"title"`
		Body  string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	post, err := h.service.CreatePost(user.ID, req.Title, req.Body)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, post)
}

func (h *Handler) InstructorQueue(w http.ResponseWriter, r *http.Request) {
	posts := h.service.ListPosts(false)
	queue := make([]map[string]interface{}, 0, len(posts))
	for _, p := range posts {
		queue = append(queue, map[string]interface{}{
			"ticketId":   "review-" + p.ID,
			"source":     "community",
			"topic":      p.Title,
			"createdAt":  p.CreatedAt,
			"priority":   "medium",
			"needsAction": true,
		})
	}
	writeJSON(w, http.StatusOK, queue)
}

func (h *Handler) AdminUpsertLearningPath(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.LearningPath
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertLearningPath(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertGuidedCourse(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.GuidedCourse
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertGuidedCourse(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertModule(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Module
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertModule(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertLesson(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Lesson
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertLesson(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertContent(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.ContentItem
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertContent(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpdateXPConfig(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var cfg domain.XPConfig
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpdateXPConfig(user.ID, cfg)
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminListUsers(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListUsers())
}

func (h *Handler) AdminListPayments(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListPaymentEvents())
}

func (h *Handler) AdminMetrics(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.GetMetrics())
}

func (h *Handler) AdminModerateHidePost(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	postID := chi.URLParam(r, "id")
	if err := h.service.HidePost(user.ID, postID); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "hidden"})
}

func (h *Handler) AdminAuditLogs(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListAuditLogs())
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func nowISO() string {
	return time.Now().Format(time.RFC3339)
}
