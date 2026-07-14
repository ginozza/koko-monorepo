package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
)

// ListUserBadges godoc: GET /profiles/{username}/badges
func (h *Handler) ListUserBadges(w http.ResponseWriter, r *http.Request) {
	username := chi.URLParam(r, "username")
	if username == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "username es requerido"})
		return
	}

	profile, ok := h.service.GetPublicProfileByUsername(username)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "perfil no encontrado"})
		return
	}

	badges := h.service.GetUserBadges(profile.ID)
	writeJSONCached(w, http.StatusOK, badges, 60)
}

// GetBadgeAssertion godoc: GET /api/badges/{id}
func (h *Handler) GetBadgeAssertion(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id es requerido"})
		return
	}

	assertion, err := h.service.GetBadgeAssertionLD(id)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "certificación no encontrada"})
		return
	}

	w.Header().Set("Content-Type", "application/ld+json")
	writeJSON(w, http.StatusOK, assertion)
}

// GetBadgeAssertionView godoc: GET /badges/{id}/view
func (h *Handler) GetBadgeAssertionView(w http.ResponseWriter, r *http.Request) {
	id := chi.URLParam(r, "id")
	if id == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "id es requerido"})
		return
	}
	assertion, err := h.service.GetBadgeAssertionView(id)
	if err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "certificación no encontrada"})
		return
	}
	writeJSONCached(w, http.StatusOK, assertion, 300)
}

// AdminCreateBadgeClass godoc: POST /admin/badge-classes
func (h *Handler) AdminCreateBadgeClass(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusNotImplemented, map[string]string{"error": "not implemented yet"})
}

// AdminListBadgeClasses godoc: GET /admin/badge-classes
func (h *Handler) AdminListBadgeClasses(w http.ResponseWriter, r *http.Request) {
	badges := h.service.ListBadgeClasses()
	writeJSON(w, http.StatusOK, badges)
}
