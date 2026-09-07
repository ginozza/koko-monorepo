package http

import (
	"net/http"

	"koko/api/internal/usecase"
)

func writeUpgradeRequired(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "private, no-store")
	writeJSON(w, http.StatusForbidden, map[string]string{
		"error":    "La prueba gratuita incluye únicamente la primera clase completa de Fundamentos de C, con sus lecturas, quizzes y práctica. Las demás clases, cursos y parciales de Koko Lab requieren un plan de pago.",
		"code":     "upgrade_required",
		"redirect": "/billing",
	})
}

func (h *Handler) RequirePaidPlan(next http.Handler) http.Handler {
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		user, ok := currentUser(r)
		if !ok {
			writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
			return
		}
		if usecase.IsTrialLearner(user) {
			writeUpgradeRequired(w)
			return
		}
		next.ServeHTTP(w, r)
	})
}
