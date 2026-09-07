package repository

import (
	"time"

	"koko/api/internal/domain"
)

type Repository interface {
	// Users
	GetUser(id string) (domain.User, bool)
	GetUserByEmail(email string) (domain.User, bool)
	GetUserByUsername(username string) (domain.User, bool)
	SaveUser(user domain.User)
	SetUserActive(id string, active bool) (domain.User, bool)
	SetUserPassword(userID, hashedPassword string) bool
	ListUsers() []domain.User
	ListRankings(limit int) []domain.RankingEntry
	HardDeleteUser(id string) (bool, error)

	// Legal documents and acceptance evidence.
	ListPublishedLegalDocuments() []domain.LegalDocument
	GetLegalDocument(documentType domain.LegalDocumentType, version string) (domain.LegalDocument, bool)
	SaveLegalAcceptance(acceptance domain.LegalAcceptance) error
	ListUserLegalAcceptances(userID string) []domain.LegalAcceptance

	// Koko Lab
	GetLabCatalog() []domain.LabChallenge
	SaveLabCatalog(catalog []domain.LabChallenge) error
	GetUserLabUnlocks(userID string) []domain.UserLabUnlock
	SaveUserLabUnlock(unlock domain.UserLabUnlock) error

	// Auth & Security
	Authenticate(email, password string) (domain.User, bool)
	SavePasswordResetToken(token string, userID string, duration time.Duration)
	ConsumePasswordResetToken(token string) (string, bool)
	RegisterExecutionAttempt(userID string, now time.Time, window time.Duration, maxEvents int) (bool, time.Duration, int)
	ConsumeExecutionCredit(userID string, maxCredits, refillAmount int, refillEvery time.Duration) (domain.User, bool, bool)
	CheckRateLimit(key string, limit int, window time.Duration) (bool, time.Duration, error)
	BlacklistToken(tokenID string, duration time.Duration)
	IsTokenBlacklisted(tokenID string) bool
	GetAuthRateLimitConfig() domain.AuthRateLimitConfig
	SetAuthRateLimitConfig(config domain.AuthRateLimitConfig)
	RecordPasswordChanged(userID string)
	GetPasswordChangedUnix(userID string) int64

	// Catalog
	ListLearningPaths(offset, limit int) ([]domain.LearningPath, int)
	GetLearningPath(id string) (domain.LearningPath, bool)
	UpsertLearningPath(lp domain.LearningPath)
	DeleteLearningPath(id string) error

	ArchiveMissingCourses(validIDs []string) error
	ListGuidedCourses(offset, limit int) ([]domain.GuidedCourse, int)
	GetGuidedCourse(id string) (domain.GuidedCourse, bool)
	UpsertGuidedCourse(gc domain.GuidedCourse)
	SyncApprovedCourse(lp domain.LearningPath, gc domain.GuidedCourse, modules []domain.Module, lessons []domain.Lesson, contents []domain.ContentItem) error
	DeleteGuidedCourse(id string) bool
	GetModule(id string) (domain.Module, bool)
	ListModulesByLearningPath(lpID string) []domain.Module
	UpsertModule(m domain.Module)
	DeleteModule(id string) bool
	GetLesson(id string) (domain.Lesson, bool)
	UpsertLesson(l domain.Lesson)
	DeleteLesson(id string) bool
	GetContent(id string) (domain.ContentItem, bool)
	UpsertContent(c domain.ContentItem)
	DeleteContent(id string) bool
	GetXPConfig() domain.XPConfig
	UpdateXPConfig(config domain.XPConfig)
	SetXPConfig(config domain.XPConfig)
	ResolvePathDomainByContent(contentID string) string

	// Progress
	GetProgress(userID string) domain.Progress
	SaveProgress(progress domain.Progress)
	GetCourseProgress(userID, courseID string) (domain.CourseProgress, bool)
	SaveCourseProgress(progress domain.CourseProgress)
	ListCourseProgressByUser(userID string) []domain.CourseProgress
	GetCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool)
	EnrollInCourse(userID, courseID string) domain.CourseEnrollment
	MarkCourseCompleted(userID, courseID string) (domain.CourseEnrollment, bool)
	GetLearningProfileRaw(userID string) domain.LearningProfileRaw

	// Community
	ListPosts(includeHidden bool, search string) []domain.CommunityPost
	GetPost(id string) (domain.CommunityPost, bool)
	AddPost(post domain.CommunityPost) domain.CommunityPost
	HidePost(id string) bool
	ListPostReplies(postID string) []domain.CommunityReply
	AddPostReply(reply domain.CommunityReply) (domain.CommunityReply, bool)
	GetReply(id string) (domain.CommunityReply, bool)
	UpdatePostReply(reply domain.CommunityReply) bool
	AddPostReport(report domain.CommunityReport) (domain.CommunityReport, bool)
	ListPostReports(status string) []domain.CommunityReport
	GetPostReport(id string) (domain.CommunityReport, bool)
	UpdatePostReport(report domain.CommunityReport) bool

	// Shop, Metadata & Reviews
	ListShopItems() []domain.ShopItem
	UnlockShopItem(userID, itemID string) (domain.User, error)
	EquipShopItem(userID, itemID string) (domain.User, error)
	ListSessions(courseID, status string) []domain.MentoringSession
	GetSession(id string) (domain.MentoringSession, bool)
	UpsertSession(session domain.MentoringSession)
	DeleteSession(id string) bool
	BookSession(userID, sessionID string) error
	ListUserBookings(userID string) []domain.MentoringSession
	GetCourseMetadata(courseID string) (domain.CourseMetadata, bool)
	UpsertCourseMetadata(metadata domain.CourseMetadata)
	ListCourseReviews(courseID string, limit int) []domain.CourseReview
	UpsertCourseReview(review domain.CourseReview) domain.CourseReview
	AddAuditLog(log domain.AuditLog)
	ListAuditLogs() []domain.AuditLog
	ExistsAuditAction(userID, action, entity, entityID string) bool
	CountAuditActions(userID, action, entity, entityID string, since time.Time) int
	CountMetrics() map[string]int
	CountCourseReviews(courseID string) int
	InvalidateRankingsCache()

	// Content Catalog Admin
	GetContentCatalog() ([]byte, bool)
	ReplaceContentCatalog(payload []byte)
	AppendContentCatalogVersion(actorID string, payload []byte)
	GetContentCatalogState() domain.ContentCatalogState
	SetPublishedContentCatalogVersion(version int) bool
	ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion
	GetContentCatalogVersion(version int) (domain.ContentCatalogVersion, bool)

	// Proposals
	CreateProposal(proposal domain.ContentProposal) domain.ContentProposal
	GetProposal(id string) (domain.ContentProposal, bool)
	UpdateProposal(proposal domain.ContentProposal) bool
	ListProposals(status string) []domain.ContentProposal
	ListProposalsByAuthor(authorID, status string) []domain.ContentProposal

	// Session Polls
	CreatePoll(poll domain.SessionPoll, options []domain.SessionPollOption) (domain.SessionPoll, error)
	GetPollBySession(sessionID string) (domain.SessionPollWithOptions, bool)
	GetPoll(pollID string) (domain.SessionPoll, bool)
	CastVote(optionID, userID string, weight int) error
	GetUserVoteInPoll(userID, pollID string) (string, bool)
	ResolvePoll(pollID string, resolvedAt time.Time) error
	CancelPoll(pollID string) error
	CountPollVotesByOption(pollID string) (map[string][2]int, int)
	GetOptionReachedCountAt(optionID string, targetCount int) (time.Time, bool)

	// OpenBadges
	ListBadgeClasses() []domain.BadgeClass
	GetBadgeClass(id string) (domain.BadgeClass, bool)
	GetBadgeClassByCourse(courseID string) (domain.BadgeClass, bool)
	CreateBadgeClass(bc domain.BadgeClass) domain.BadgeClass
	CreateBadgeAssertion(a domain.BadgeAssertion) (domain.BadgeAssertion, error)
	GetBadgeAssertion(id string) (domain.BadgeAssertion, bool)
	ListUserBadgeAssertions(userID string) []domain.BadgeAssertion
	HasBadgeAssertion(userID, badgeClassID string) bool

	// Subscriptions
	ListExpiringSubscriptions(days int) []domain.User

	// Payments
	CreatePayment(payment domain.PaymentEvent) error
	GetPaymentByKey(idempotencyKey string) (domain.PaymentEvent, bool)
	GetPayment(id string) (domain.PaymentEvent, bool)
	UpdatePaymentStatus(id string, status domain.PaymentStatus, providerRef string) error
	ListPaymentEvents() []domain.PaymentEvent

	// Idempotency (Redis-backed)
	SetIdempotencyResult(key string, resultJSON string, ttl time.Duration)
	GetIdempotencyResult(key string) (string, bool)

	// XP (atomic)
	AddUserXP(userID string, amount int) error

	// Idempotency for XP awards (Redis-backed)
	SetNXWithTTL(key string, value string, ttl time.Duration) bool

	// Refund tracking (Redis-backed)
	IncrRefundCount(userID string) (int, error)
	GetRefundCount(userID string) (int, error)
	SetRefundLock(paymentID string) bool
	HasRefundLock(paymentID string) bool
	SetRefundEligibilityCache(paymentID string, resultJSON string, ttl time.Duration)
	GetRefundEligibilityCache(paymentID string) (string, bool)

	// Monitoring & Audit
	RecordClientError(userID string, err domain.AuditLog) error
	RecordMonitorLoginAttempt(userID, outcome, reason string)

	// Admin time-series aggregations
	GetMonthlyRevenue(since time.Time) []domain.MonthlyAggregation
	GetMonthlyUserRegistrations(since time.Time) []domain.MonthlyCount
	GetPlanDistribution() map[string]int
	GetPaymentSummaryByStatus() map[string]int
	GetMentoringSessionStats() (total int, avgFillRate float64)
	ListAuditLogsByAction(action string, since time.Time, limit int) []domain.AuditLog
	CountActiveUsers(since time.Time) int
	CountActiveUsersByPeriod(since time.Time) []domain.DailyActiveUser
	CountExpiredPlans() int
	CountPaidUsers() int
	GetCourseEnrollmentStats() []domain.CourseEnrollmentStat
	CountClientErrorsByRoute(since time.Time) []domain.RouteErrorStat
	GetMonthlyCosts() domain.MonthlyCostsConfig
	SetMonthlyCosts(config domain.MonthlyCostsConfig)
}
