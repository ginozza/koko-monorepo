package repository

import (
	"fmt"
	"sort"
	"time"

	"koko/api/internal/domain"
)

type MockRepository struct {
	Users              map[string]domain.User
	Posts              map[string]domain.CommunityPost
	Replies            map[string]domain.CommunityReply
	Sessions           map[string]domain.MentoringSession
	Catalog            []byte
	AuditLogs          []domain.AuditLog
	Blacklist          map[string]bool
	RateLimits         map[string]int
	AuthConfig         domain.AuthRateLimitConfig
	PaymentEvents      map[string]domain.PaymentEvent
	IdempotencyResults map[string]string
	ShopItems          []domain.ShopItem
	CourseProgress     map[string]domain.CourseProgress
	CatalogVersions    []domain.ContentCatalogVersion
	CatalogState       domain.ContentCatalogState
}

func NewMockRepository() *MockRepository {
		return &MockRepository{
			Users:              make(map[string]domain.User),
			Posts:              make(map[string]domain.CommunityPost),
			Replies:            make(map[string]domain.CommunityReply),
			Sessions:           make(map[string]domain.MentoringSession),
			Blacklist:          make(map[string]bool),
			RateLimits:         make(map[string]int),
			PaymentEvents:      make(map[string]domain.PaymentEvent),
			IdempotencyResults: make(map[string]string),
			CourseProgress:     make(map[string]domain.CourseProgress),
		}
	}

func (m *MockRepository) GetUser(id string) (domain.User, bool) { u, ok := m.Users[id]; return u, ok }
func (m *MockRepository) GetUserByEmail(email string) (domain.User, bool) {
	for _, u := range m.Users {
		if u.Email == email { return u, true }
	}
	return domain.User{}, false
}
func (m *MockRepository) GetUserByUsername(username string) (domain.User, bool) {
	for _, u := range m.Users {
		if u.Username == username { return u, true }
	}
	return domain.User{}, false
}
func (m *MockRepository) SaveUser(user domain.User) { m.Users[user.ID] = user }
func (m *MockRepository) SetUserActive(id string, active bool) (domain.User, bool) {
	if u, ok := m.Users[id]; ok {
		u.IsActive = active
		m.Users[id] = u
		return u, true
	}
	return domain.User{}, false
}
func (m *MockRepository) SetUserPassword(userID, hashedPassword string) bool {
	if u, ok := m.Users[userID]; ok {
		u.Password = hashedPassword
		m.Users[userID] = u
		return true
	}
	return false
}
func (m *MockRepository) ListUsers() []domain.User {
	var list []domain.User
	for _, u := range m.Users { list = append(list, u) }
	sort.Slice(list, func(i, j int) bool { return list[i].ID < list[j].ID })
	return list
}
func (m *MockRepository) ListRankings(limit int) []domain.RankingEntry {
	if limit <= 0 {
		limit = 20
	}
	var entries []domain.RankingEntry
	rank := 1
	for _, u := range m.Users {
		if !u.IsActive {
			continue
		}
		entries = append(entries, domain.RankingEntry{
			Rank:         rank,
			UserID:       u.ID,
			Name:         u.Name,
			Username:     u.Username,
			AvatarPreset: u.AvatarPreset,
			Level:        u.Level,
			Streak:       u.Streak,
			GlobalXP:     u.GlobalXP,
			Badge:        u.EquippedBadge,
		})
		rank++
		if len(entries) >= limit {
			break
		}
	}
	return entries
}
func (m *MockRepository) HardDeleteUser(id string) bool { delete(m.Users, id); return true }

func (m *MockRepository) Authenticate(email, password string) (domain.User, bool) {
	u, ok := m.GetUserByEmail(email)
	return u, ok
}
func (m *MockRepository) SavePasswordResetToken(token string, userID string, duration time.Duration) {}
func (m *MockRepository) ConsumePasswordResetToken(token string) (string, bool) { return "", false }
func (m *MockRepository) RegisterExecutionAttempt(userID string, now time.Time, window time.Duration, maxEvents int) (bool, time.Duration, int) { return true, 0, 0 }
func (m *MockRepository) ConsumeExecutionCredit(userID string, maxCredits, refillAmount int, refillEvery time.Duration) (domain.User, bool, bool) { return m.Users[userID], true, true }
func (m *MockRepository) CheckRateLimit(key string, limit int, window time.Duration) (bool, time.Duration, error) { return true, 0, nil }
func (m *MockRepository) BlacklistToken(tokenID string, duration time.Duration) { m.Blacklist[tokenID] = true }
func (m *MockRepository) IsTokenBlacklisted(tokenID string) bool { return m.Blacklist[tokenID] }
func (m *MockRepository) GetAuthRateLimitConfig() domain.AuthRateLimitConfig { return m.AuthConfig }
func (m *MockRepository) SetAuthRateLimitConfig(config domain.AuthRateLimitConfig) { m.AuthConfig = config }
func (m *MockRepository) RecordPasswordChanged(userID string)                   {}
func (m *MockRepository) GetPasswordChangedUnix(userID string) int64            { return 0 }

func (m *MockRepository) ListLearningPaths() []domain.LearningPath { return nil }
func (m *MockRepository) GetLearningPath(id string) (domain.LearningPath, bool) { return domain.LearningPath{}, false }
func (m *MockRepository) UpsertLearningPath(lp domain.LearningPath) {}
func (m *MockRepository) DeleteLearningPath(id string) bool { return true }
func (m *MockRepository) ListGuidedCourses() []domain.GuidedCourse { return nil }
func (m *MockRepository) GetGuidedCourse(id string) (domain.GuidedCourse, bool) { return domain.GuidedCourse{}, false }
func (m *MockRepository) UpsertGuidedCourse(gc domain.GuidedCourse) {}
func (m *MockRepository) DeleteGuidedCourse(id string) bool { return true }
func (m *MockRepository) GetModule(id string) (domain.Module, bool) { return domain.Module{}, false }
func (m *MockRepository) UpsertModule(mod domain.Module) {}
func (m *MockRepository) DeleteModule(id string) bool { return true }
func (m *MockRepository) GetLesson(id string) (domain.Lesson, bool) { return domain.Lesson{}, false }
func (m *MockRepository) UpsertLesson(l domain.Lesson) {}
func (m *MockRepository) DeleteLesson(id string) bool { return true }
func (m *MockRepository) GetContent(id string) (domain.ContentItem, bool) { return domain.ContentItem{}, false }
func (m *MockRepository) UpsertContent(c domain.ContentItem) {}
func (m *MockRepository) DeleteContent(id string) bool { return true }
func (m *MockRepository) GetXPConfig() domain.XPConfig { return domain.XPConfig{} }
func (m *MockRepository) UpdateXPConfig(config domain.XPConfig) {}
func (m *MockRepository) SetXPConfig(config domain.XPConfig) {}
func (m *MockRepository) ResolvePathDomainByContent(contentID string) string { return "compilers" }

func (m *MockRepository) GetProgress(userID string) domain.Progress { return domain.Progress{} }
func (m *MockRepository) SaveProgress(progress domain.Progress) {}
func (m *MockRepository) GetCourseProgress(userID, courseID string) (domain.CourseProgress, bool) { key := userID + ":" + courseID; p, ok := m.CourseProgress[key]; return p, ok }
func (m *MockRepository) SaveCourseProgress(progress domain.CourseProgress) { key := progress.UserID + ":" + progress.CourseID; m.CourseProgress[key] = progress }
func (m *MockRepository) ListCourseProgressByUser(userID string) []domain.CourseProgress { var list []domain.CourseProgress; for _, p := range m.CourseProgress { if p.UserID == userID { list = append(list, p) } }; return list }
func (m *MockRepository) GetCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool) { return domain.CourseEnrollment{}, false }
func (m *MockRepository) EnrollInCourse(userID, courseID string) domain.CourseEnrollment { return domain.CourseEnrollment{} }
func (m *MockRepository) MarkCourseCompleted(userID, courseID string) (domain.CourseEnrollment, bool) { return domain.CourseEnrollment{}, false }

func (m *MockRepository) ListPosts(includeHidden bool, search string) []domain.CommunityPost { return nil }
func (m *MockRepository) GetPost(id string) (domain.CommunityPost, bool) { return m.Posts[id], true }
func (m *MockRepository) AddPost(post domain.CommunityPost) domain.CommunityPost { m.Posts[post.ID] = post; return post }
func (m *MockRepository) HidePost(id string) bool { return false }
func (m *MockRepository) ListPostReplies(postID string) []domain.CommunityReply { return nil }
func (m *MockRepository) AddPostReply(reply domain.CommunityReply) (domain.CommunityReply, bool) { if reply.ID == "" { reply.ID = fmt.Sprintf("reply-%d", len(m.Replies)+1) }; m.Replies[reply.ID] = reply; return reply, true }
func (m *MockRepository) GetReply(id string) (domain.CommunityReply, bool) { r, ok := m.Replies[id]; return r, ok }
func (m *MockRepository) UpdatePostReply(reply domain.CommunityReply) bool { return true }
func (m *MockRepository) AddPostReport(report domain.CommunityReport) (domain.CommunityReport, bool) { return report, true }
func (m *MockRepository) ListPostReports(status string) []domain.CommunityReport { return nil }
func (m *MockRepository) GetPostReport(id string) (domain.CommunityReport, bool) { return domain.CommunityReport{}, false }
func (m *MockRepository) UpdatePostReport(report domain.CommunityReport) bool { return true }

func (m *MockRepository) ListShopItems() []domain.ShopItem { if m.ShopItems == nil { return []domain.ShopItem{{ID: "badge-bootcamp", Kind: "badge", Name: "Bootcamp", XPPrice: 0}} }; return m.ShopItems }
func (m *MockRepository) UnlockShopItem(userID, itemID string) (domain.User, error) { return m.Users[userID], nil }
func (m *MockRepository) EquipShopItem(userID, itemID string) (domain.User, error) { return m.Users[userID], nil }

func (m *MockRepository) ListSessions(courseID, status string) []domain.MentoringSession { return nil }
func (m *MockRepository) GetSession(id string) (domain.MentoringSession, bool) { return m.Sessions[id], true }
func (m *MockRepository) UpsertSession(session domain.MentoringSession) { m.Sessions[session.ID] = session }
func (m *MockRepository) DeleteSession(id string) bool { delete(m.Sessions, id); return true }
func (m *MockRepository) BookSession(userID, sessionID string) error { return nil }
func (m *MockRepository) ListUserBookings(userID string) []domain.MentoringSession { return nil }

func (m *MockRepository) GetCourseMetadata(courseID string) (domain.CourseMetadata, bool) { return domain.CourseMetadata{}, false }
func (m *MockRepository) UpsertCourseMetadata(metadata domain.CourseMetadata) {}
func (m *MockRepository) ListCourseReviews(courseID string, limit int) []domain.CourseReview { return nil }
func (m *MockRepository) UpsertCourseReview(review domain.CourseReview) domain.CourseReview { return review }
func (m *MockRepository) AddAuditLog(log domain.AuditLog) { m.AuditLogs = append(m.AuditLogs, log) }
func (m *MockRepository) ListAuditLogs() []domain.AuditLog { return m.AuditLogs }
func (m *MockRepository) ExistsAuditAction(userID, action, entity, entityID string) bool {
	for _, l := range m.AuditLogs {
		if l.ActorID != userID { continue }
		if l.Action != action { continue }
		if entity != "" && l.Entity != entity { continue }
		if entityID != "" && l.EntityID != entityID { continue }
		return true
	}
	return false
}
func (m *MockRepository) CountCourseReviews(courseID string) int {
	return 0
}
func (m *MockRepository) InvalidateRankingsCache() {}

func (m *MockRepository) CountAuditActions(userID, action, entity, entityID string, since time.Time) int {
	count := 0
	for _, l := range m.AuditLogs {
		if l.ActorID != userID { continue }
		if l.Action != action { continue }
		if entity != "" && l.Entity != entity { continue }
		if entityID != "" && l.EntityID != entityID { continue }
		if !since.IsZero() && l.CreatedAt.Before(since) { continue }
		count++
	}
	return count
}
func (m *MockRepository) CountMetrics() map[string]int { return nil }

func (m *MockRepository) GetContentCatalog() ([]byte, bool) { return m.Catalog, true }
func (m *MockRepository) ReplaceContentCatalog(payload []byte) { m.Catalog = payload }
func (m *MockRepository) AppendContentCatalogVersion(actorID string, payload []byte) { v := domain.ContentCatalogVersion{Version: len(m.CatalogVersions) + 1, ActorID: actorID, CreatedAt: time.Now(), Payload: payload}; m.CatalogVersions = append(m.CatalogVersions, v); m.CatalogState.LatestVersion = v.Version }
func (m *MockRepository) GetContentCatalogState() domain.ContentCatalogState { return m.CatalogState }
func (m *MockRepository) SetPublishedContentCatalogVersion(version int) bool { m.CatalogState.PublishedVersion = version; return true }
func (m *MockRepository) ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion { return nil }
func (m *MockRepository) GetContentCatalogVersion(version int) (domain.ContentCatalogVersion, bool) { for _, v := range m.CatalogVersions { if v.Version == version { return v, true } }; return domain.ContentCatalogVersion{}, false }

func (m *MockRepository) CreateProposal(proposal domain.ContentProposal) domain.ContentProposal { return proposal }
func (m *MockRepository) GetProposal(id string) (domain.ContentProposal, bool) { return domain.ContentProposal{}, false }
func (m *MockRepository) UpdateProposal(proposal domain.ContentProposal) bool { return true }
func (m *MockRepository) ListProposals(status string) []domain.ContentProposal { return nil }
func (m *MockRepository) ListProposalsByAuthor(authorID, status string) []domain.ContentProposal { return nil }

func (m *MockRepository) ListExpiringSubscriptions(days int) []domain.User {
	var expiring []domain.User
	for _, u := range m.Users {
		if u.PlanExpiresAt != nil && !u.PlanExpiresAt.IsZero() {
			cutoff := time.Now().Add(time.Duration(days) * 24 * time.Hour)
			if u.PlanExpiresAt.Before(cutoff) && u.PlanExpiresAt.After(time.Now()) {
				expiring = append(expiring, u)
			}
		}
	}
	return expiring
}

func (m *MockRepository) CreatePayment(payment domain.PaymentEvent) error {
	m.PaymentEvents[payment.ID] = payment
	return nil
}
func (m *MockRepository) GetPaymentByKey(idempotencyKey string) (domain.PaymentEvent, bool) {
	for _, p := range m.PaymentEvents {
		if p.IdempotencyKey == idempotencyKey {
			return p, true
		}
	}
	return domain.PaymentEvent{}, false
}
func (m *MockRepository) GetPayment(id string) (domain.PaymentEvent, bool) {
	p, ok := m.PaymentEvents[id]
	return p, ok
}
func (m *MockRepository) UpdatePaymentStatus(id string, status domain.PaymentStatus, providerRef string) error {
	if p, ok := m.PaymentEvents[id]; ok {
		p.Status = status
		p.ProviderReference = providerRef
		now := time.Now()
		p.ConfirmedAt = &now
		m.PaymentEvents[id] = p
	}
	return nil
}
func (m *MockRepository) SetIdempotencyResult(key string, resultJSON string, ttl time.Duration) {
	m.IdempotencyResults[key] = resultJSON
}
func (m *MockRepository) GetIdempotencyResult(key string) (string, bool) {
	val, ok := m.IdempotencyResults[key]
	return val, ok
}
func (m *MockRepository) ListPaymentEvents() []domain.PaymentEvent {
	var list []domain.PaymentEvent
	for _, p := range m.PaymentEvents {
		list = append(list, p)
	}
	return list
}
func (m *MockRepository) AddUserXP(userID string, amount int) error {
	if u, ok := m.Users[userID]; ok {
		u.GlobalXP += amount
		m.Users[userID] = u
	}
	return nil
}
func (m *MockRepository) SetNXWithTTL(key string, value string, ttl time.Duration) bool {
	if _, exists := m.IdempotencyResults[key]; exists {
		return false
	}
	m.IdempotencyResults[key] = value
	return true
}
func (m *MockRepository) IncrRefundCount(userID string) (int, error) { return 0, nil }
func (m *MockRepository) GetRefundCount(userID string) (int, error) { return 0, nil }
func (m *MockRepository) SetRefundLock(paymentID string) bool { return true }
func (m *MockRepository) HasRefundLock(paymentID string) bool { return false }
func (m *MockRepository) SetRefundEligibilityCache(paymentID string, resultJSON string, ttl time.Duration) {}
func (m *MockRepository) GetRefundEligibilityCache(paymentID string) (string, bool) { return "", false }
func (m *MockRepository) RecordClientError(userID string, err domain.AuditLog) error { return nil }
func (m *MockRepository) RecordMonitorLoginAttempt(userID, outcome, reason string) {}
