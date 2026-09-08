package http

import (
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/chi/v5/middleware"

	"koko/api/internal/domain"
)

func (h *Handler) Router() http.Handler {
	r := chi.NewRouter()
	r.Use(middleware.RequestID)
	r.Use(middleware.RealIP)
	r.Use(middleware.Logger)
	r.Use(middleware.Recoverer)
	r.Use(h.corsMiddleware)
	r.Use(securityHeadersMiddleware)
	r.Use(h.CSRFMiddleware)
	r.Use(ETagMiddleware)

	r.Get("/health", h.Health)
	r.Get("/legal/documents", h.ListLegalDocuments)
	r.With(h.RequireAuth).Get("/legal/acceptance-status", h.LegalAcceptanceStatus)
	r.With(h.RequireAuth).Post("/legal/acceptances", h.AcceptLegalDocuments)

	r.Route("/auth", func(r chi.Router) {
		r.With(h.LoginRateLimit).Post("/forgot-password", h.ForgotPassword)
		r.With(h.LoginRateLimit).Post("/reset-password", h.ResetPassword)
		r.With(h.LoginRateLimit).Post("/register", h.Register)
		r.With(h.LoginRateLimit).Post("/login", h.Login)
		r.With(h.MonitorLoginRateLimit).Post("/monitor/login", h.MonitorLogin)
		r.With(h.LoginRateLimit).Post("/google", h.GoogleLogin)
		r.With(h.RequireAuth).Post("/logout", h.Logout)
		r.With(h.RequireAuth).Get("/me", h.Me)
		r.With(h.RequireAuth).Patch("/profile", h.UpdateProfile)
		r.With(h.RequireAuth).Patch("/membership", h.UpdateMembership)
		r.With(h.RequireAuth).Post("/delete-account", h.RequestAccountDeletion)
	})

	r.Get("/learning-paths", h.ListLearningPaths)
	r.Get("/learning-paths/{id}", h.GetLearningPath)
	r.Get("/guided-courses", h.ListGuidedCourses)
	r.Get("/guided-courses/{id}", h.GetGuidedCourse)
	r.Get("/modules/{id}", h.GetModule)
	r.With(h.RequireAuth, h.RequirePlan).Get("/lessons/{id}", h.GetLesson)
	r.With(h.RequireAuth, h.RequirePlan).Get("/content/{id}", h.GetContent)

	// Public read-only endpoints for marketing pages.
	r.Get("/public/profiles/{username}", h.GetPublicProfilePublic)
	r.Get("/public/profiles/id/{id}", h.GetPublicProfileByIDPublic)
	r.Get("/public/sessions", h.ListPublicSessions)
	r.Get("/public/courses/{courseID}/metadata", h.GetCourseMetadataPublic)
	r.Get("/public/courses/{courseID}/reviews", h.ListCourseReviewsPublic)
	r.Get("/public/courses/{courseID}/monitors", h.ListCourseMonitorsPublic)

	r.Route("/community", func(r chi.Router) {
		r.With(h.CommunityRateLimit).Get("/posts", h.ListPosts)
		r.With(h.RequireAuth, h.PostRateLimit).Post("/posts", h.CreatePost)
		r.With(h.CommunityRateLimit).Get("/posts/{id}", h.GetPost)
		r.With(h.CommunityRateLimit).Get("/posts/{id}/replies", h.ListPostReplies)
		r.With(h.RequireAuth, h.ReplyRateLimit).Post("/posts/{id}/replies", h.CreatePostReply)
		r.With(h.RequireAuth).Post("/posts/{id}/report", h.ReportPost)
		r.With(h.RequireAuth).Post("/replies/{id}/report", h.ReportReply)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/replies/{id}/verify", h.VerifyReply)
	})

	r.With(h.RequireAuth, h.RequirePlan).Route("/progress", func(r chi.Router) {
		r.Get("/me", h.GetProgressMe)
		r.Get("/rankings", h.GetRankings)
		r.Get("/activity/me", h.ListMyActivity)
		r.Get("/courses", h.ListMyCourseProgress)
		r.Get("/courses/{courseID}", h.GetMyCourseProgress)
		r.Put("/courses/{courseID}", h.SaveMyCourseProgress)
		r.Get("/learning-profile/{username}", h.GetLearningProfile)
	})

	r.With(h.RequireAuth, h.RequirePlan).Route("/courses", func(r chi.Router) {
		r.Get("/{courseID}/enrollment", h.GetMyCourseEnrollment)
		r.Post("/{courseID}/enroll", h.EnrollInCourse)
		r.Post("/{courseID}/reviews", h.UpsertCourseReview)
	})

	r.Route("/lab", func(r chi.Router) {
		// A previously unlocked partial remains reopenable, but only while the
		// learner has an active plan. RequirePlan also handles expired plans.
		r.With(h.RequireAuth, h.RequirePlan, h.RequirePaidPlan).Get("/catalog", h.GetLabCatalog)
		r.With(h.RequireAuth, h.RequirePlan, h.RequirePaidPlan).Post("/unlock/{id}", h.UnlockLabChallenge)
		r.With(h.RequireAuth, h.RequirePlan, h.RequirePaidPlan).Post("/execute/{id}", h.ExecuteLabChallenge)
		r.With(h.RequireAuth, h.RequirePlan, h.RequirePaidPlan).Post("/hint/{id}", h.GetLabHint)
	})

	r.With(h.RequireAuth, h.RequirePlan).Route("/shop", func(r chi.Router) {
		r.Get("/items", h.ListShopItems)
		r.Get("/me", h.GetShopMe)
		r.Post("/unlock", h.UnlockShopItem)
		r.Post("/equip", h.EquipShopItem)
	})


	r.With(h.RequireAuth).Get("/profiles/{username}", h.GetPublicProfile)
	r.With(h.RequireAuth).Get("/profiles/id/{id}", h.GetPublicProfileByID)
	r.With(h.RequireAuth).Get("/profiles/{username}/badges", h.ListUserBadges)

	// OpenBadges (public verification endpoint)
	r.Get("/badges/{id}", h.GetBadgeAssertion)
	r.Get("/badges/{id}/view", h.GetBadgeAssertionView)

	r.With(h.RequireAuth, h.RequirePlan).Post("/content/{id}/submit", h.SubmitContent)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/content/catalog", h.GetContentCatalog)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Put("/instructor/content/catalog", h.ReplaceContentCatalog)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Put("/instructor/courses/{courseID}/metadata", h.UpsertCourseMetadata)

	r.With(h.RequireAuth).Post("/telemetry/client-errors", h.ReportClientError)
	r.With(h.RequireAuth).Post("/telemetry/access-attempts", h.ReportAccessAttempt)

	// Mentoring sessions — external platform links managed by monitors.
	r.With(h.RequireAuth).Get("/sessions", h.ListSessions)
	r.With(h.RequireAuth).Get("/sessions/my-bookings", h.ListMyBookings)
	r.With(h.RequireAuth).Get("/sessions/{id}", h.GetSession)
	r.With(h.RequireAuth, h.RequirePlan).Post("/sessions/{id}/book", h.ScheduleMentoring)
		r.With(h.RequireAuth).Post("/sessions/{id}/checkout", h.SessionCheckout)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/sessions", h.CreateSession)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Patch("/sessions/{id}", h.UpdateSession)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Delete("/sessions/{id}", h.DeleteSession)

		// Session polls
		r.With(h.RequireAuth).Get("/sessions/{sessionId}/poll", h.GetPoll)
		r.With(h.RequireAuth, h.RequirePlan).Post("/sessions/{sessionId}/poll/vote", h.CastVote)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/sessions/{sessionId}/poll", h.CreatePoll)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Patch("/sessions/{sessionId}/poll/resolve", h.ResolvePoll)

		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/reviews", h.InstructorQueue)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/reports/{id}/resolve", h.InstructorResolveReport)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/reports/{id}/dismiss", h.InstructorDismissReport)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/reports/history", h.InstructorReportHistory)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/moderation/posts/{id}/hide", h.AdminModerateHidePost)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/proposals", h.InstructorSubmitProposal)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/proposals/mine", h.InstructorMyProposals)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/monitors", h.AdminListMonitors)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/media/upload", h.AdminUploadMedia)
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Post("/instructor/media/generate", h.AdminGenerateMedia)

	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin)).Route("/admin", func(r chi.Router) {
		r.Post("/lab/catalog", h.AdminUpdateLabCatalog)
		r.Post("/learning-paths", h.AdminUpsertLearningPath)
		r.Delete("/learning-paths/{id}", h.AdminDeleteLearningPath)
		r.Post("/guided-courses", h.AdminUpsertGuidedCourse)
		r.Post("/modules", h.AdminUpsertModule)
		r.Post("/lessons", h.AdminUpsertLesson)
		r.Post("/content", h.AdminUpsertContent)
		r.Patch("/xp-config", h.AdminUpdateXPConfig)
		r.Get("/users", h.AdminListUsers)
		r.Post("/users", h.AdminCreateUser)
		r.Patch("/users/{id}/status", h.AdminSetUserStatus)
		r.Patch("/users/{id}/plan", h.AdminUpdateUserPlan)
		r.Delete("/users/{id}", h.AdminHardDeleteUser)
		r.Get("/monitors", h.AdminListMonitors)
		r.Post("/monitors", h.AdminCreateMonitor)
		r.Patch("/monitors/{id}", h.AdminUpdateMonitor)
		r.Delete("/monitors/{id}", h.AdminDeleteMonitor)
		r.Get("/monitors/metrics", h.AdminMonitorMetrics)
		r.Get("/payments", h.AdminListPayments)
			r.Get("/transactions", h.AdminListTransactions)
			r.Post("/send-mentoring-reminders", h.AdminSendMentoringReminders)
		r.Get("/metrics", h.AdminMetrics)
		r.Post("/moderation/posts/{id}/hide", h.AdminModerateHidePost)
		r.Get("/audit-logs", h.AdminAuditLogs)
			r.Get("/audit-logs/filtered", h.AdminAuditLogsFiltered)
			r.Get("/timeseries", h.AdminTimeSeries)
			r.Get("/analytics/*", h.AdminAnalyticsProxy)
			r.Get("/costs", h.AdminGetCosts)
			r.Patch("/costs", h.AdminUpdateCosts)
		r.Get("/content/catalog/state", h.AdminGetContentCatalogState)
		r.Get("/content/catalog/versions", h.AdminListContentCatalogVersions)
		r.Post("/content/catalog/publish", h.AdminPublishContentCatalogVersion)
		r.Post("/content/catalog/rollback", h.AdminRollbackContentCatalogVersion)
		r.Get("/content/catalog/compare", h.AdminCompareContentCatalogVersions)
		r.Post("/content/catalog/sync", h.AdminSyncCatalogCourses)
		r.Get("/proposals", h.AdminListProposals)
		r.Post("/proposals/{id}/approve", h.AdminApproveProposal)
		r.Post("/proposals/{id}/reject", h.AdminRejectProposal)
		r.Get("/rate-limit/auth", h.AdminGetAuthRateLimit)
		r.Patch("/rate-limit/auth", h.AdminUpdateAuthRateLimit)
	})

	// Payment routes
	r.With(h.RequireAuth).Post("/payments", h.RetiredPaymentEndpoint)
	r.With(h.RequireAuth).Get("/payments/{id}", h.GetPayment)
	r.With(h.RequireAuth).Get("/payments/{id}/activity-summary", h.GetPaymentActivitySummary)
	r.With(h.RequireAuth).Post("/payments/{id}/refund-check", h.CheckRefund)
	r.Post("/payments/webhook", h.RetiredPaymentEndpoint)

		// Billing & Wompi
 r.Get("/billing/catalog",h.BillingCatalog)
 r.With(h.RequireAuth).Get("/billing/renewal/config",h.RenewalConfig)
 r.With(h.RequireAuth).Post("/billing/renewal/authorize",h.AuthorizeRenewal)
 r.With(h.RequireAuth).Get("/billing/subscription",h.BillingState)
 r.With(h.RequireAuth).Post("/billing/cancel",h.CancelBilling)
 r.With(h.RequireAuth).Get("/billing/transactions/{reference}",h.BillingTransaction)
 r.With(h.RequireAuth).Post("/billing/transactions/{reference}/sync",h.SyncBillingTransaction)
		r.With(h.RequireAuth).Post("/billing/checkout", h.BillingCheckout)
		r.With(h.RequireAuth).Get("/billing/invites", h.GetSubscriptionInvites)
		r.With(h.RequireAuth).Post("/billing/redeem", h.RedeemSubscriptionInvite)
		r.With(h.RequireAuth).Post("/billing/leave-duo", h.LeaveDuoPlan)
		r.Post("/webhooks/wompi", h.WompiWebhook)

		// Bunny CDN status (no keys exposed to client)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin, domain.RoleInstructor)).Get("/instructor/bunny/status", h.BunnyStatus)

		// Admin subscription routes
	r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin)).Get("/admin/badge-classes", h.AdminListBadgeClasses)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin)).Post("/admin/badge-classes", h.AdminCreateBadgeClass)
		r.With(h.RequireAuth, h.RequireRoles(domain.RoleAdmin)).Get("/admin/subscriptions/expiring", h.ListExpiringSubscriptions)

	return r
}
