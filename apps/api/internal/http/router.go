package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"bajonivel/api/internal/domain"
)

func (h *Handler) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(corsMiddleware)

	r.Get("/health", h.Health)

	r.Route("/auth", func(r chi.Router) {
		r.Post("/login", h.Login)
		r.With(h.RequireAuth).Get("/me", h.Me)
	})

	r.Get("/learning-paths", h.ListLearningPaths)
	r.Get("/learning-paths/{id}", h.GetLearningPath)
	r.Get("/guided-courses", h.ListGuidedCourses)
	r.Get("/guided-courses/{id}", h.GetGuidedCourse)
	r.Get("/modules/{id}", h.GetModule)
	r.Get("/lessons/{id}", h.GetLesson)
	r.Get("/content/{id}", h.GetContent)

	r.Route("/community", func(r chi.Router) {
		r.Get("/posts", h.ListPosts)
		r.With(h.RequireAuth).Post("/posts", h.CreatePost)
	})

	r.With(h.RequireAuth).Route("/progress", func(r chi.Router) {
		r.Get("/me", h.GetProgressMe)
	})

	r.With(h.RequireAuth).Post("/content/{id}/submit", h.SubmitContent)

	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/reviews", h.InstructorQueue)

	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin)).Route("/admin", func(r chi.Router) {
		r.Post("/learning-paths", h.AdminUpsertLearningPath)
		r.Post("/guided-courses", h.AdminUpsertGuidedCourse)
		r.Post("/modules", h.AdminUpsertModule)
		r.Post("/lessons", h.AdminUpsertLesson)
		r.Post("/content", h.AdminUpsertContent)
		r.Patch("/xp-config", h.AdminUpdateXPConfig)
		r.Get("/users", h.AdminListUsers)
		r.Get("/payments", h.AdminListPayments)
		r.Get("/metrics", h.AdminMetrics)
		r.Post("/moderation/posts/{id}/hide", h.AdminModerateHidePost)
		r.Get("/audit-logs", h.AdminAuditLogs)
	})

	return r
}
