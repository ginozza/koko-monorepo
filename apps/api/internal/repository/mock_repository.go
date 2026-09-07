package repository

import (
	"fmt"
	"sort"
	"time"

	"koko/api/internal/domain"
)

type MockRepository struct {
	Users               map[string]domain.User
	Posts               map[string]domain.CommunityPost
	Replies             map[string]domain.CommunityReply
	Sessions            map[string]domain.MentoringSession
	Catalog             []byte
	AuditLogs           []domain.AuditLog
	Blacklist           map[string]bool
	RateLimits          map[string]int
	AuthConfig          domain.AuthRateLimitConfig
	PaymentEvents       map[string]domain.PaymentEvent
	IdempotencyResults  map[string]string
	ShopItems           []domain.ShopItem
	CourseProgress      map[string]domain.CourseProgress
	CatalogVersions     []domain.ContentCatalogVersion
	CatalogState        domain.ContentCatalogState
	Polls               map[string]domain.SessionPoll
	PollOptions         map[string][]domain.SessionPollOption
	PollVotes           map[string][]domain.SessionPollVote
	BadgeClasses        map[string]domain.BadgeClass
	BadgeAssertions     map[string]domain.BadgeAssertion
	LearningPaths       map[string]domain.LearningPath
	GuidedCourses       map[string]domain.GuidedCourse
	Enrollments         map[string]domain.CourseEnrollment
	CourseReviews       map[string]domain.CourseReview
	PostReports         map[string][]domain.CommunityReport
	ProgressStore       map[string]domain.Progress
	XPConfig            domain.XPConfig
	Proposals           map[string]domain.ContentProposal
	passwordChanged     map[string]int64
	passwordResetTokens map[string]passwordResetEntry
	LegalDocuments      map[string]domain.LegalDocument
	LegalAcceptances    []domain.LegalAcceptance
	LabCatalog          []domain.LabChallenge
	LabUnlocks          map[string][]domain.UserLabUnlock
}

type passwordResetEntry struct {
	userID    string
	expiresAt time.Time
}

func NewMockRepository() *MockRepository {
	return &MockRepository{
		Users:               make(map[string]domain.User),
		Posts:               make(map[string]domain.CommunityPost),
		Replies:             make(map[string]domain.CommunityReply),
		Sessions:            make(map[string]domain.MentoringSession),
		Blacklist:           make(map[string]bool),
		RateLimits:          make(map[string]int),
		PaymentEvents:       make(map[string]domain.PaymentEvent),
		IdempotencyResults:  make(map[string]string),
		CourseProgress:      make(map[string]domain.CourseProgress),
		Polls:               make(map[string]domain.SessionPoll),
		PollOptions:         make(map[string][]domain.SessionPollOption),
		PollVotes:           make(map[string][]domain.SessionPollVote),
		BadgeClasses:        make(map[string]domain.BadgeClass),
		BadgeAssertions:     make(map[string]domain.BadgeAssertion),
		LearningPaths:       make(map[string]domain.LearningPath),
		GuidedCourses:       make(map[string]domain.GuidedCourse),
		Enrollments:         make(map[string]domain.CourseEnrollment),
		Proposals:           make(map[string]domain.ContentProposal),
		passwordResetTokens: make(map[string]passwordResetEntry),
		passwordChanged:     make(map[string]int64),
		LabUnlocks:          make(map[string][]domain.UserLabUnlock),
		LegalDocuments: map[string]domain.LegalDocument{
			"terms:2026-08-v1": {
				DocumentType: domain.LegalDocumentTerms, Version: "2026-08-v1", Title: "Términos y Condiciones de Uso de Koko", DocumentURL: "/terms", ContentHash: "386a3bb9ba171861c11f4ffe5aacb19e9fcd0927ae9d37f6400090a80fdfc5b6", EffectiveAt: time.Date(2026, 8, 9, 0, 0, 0, 0, time.UTC),
			},
			"privacy:2026-08-v1": {
				DocumentType: domain.LegalDocumentPrivacy, Version: "2026-08-v1", Title: "Política de Tratamiento de Datos Personales", DocumentURL: "/privacy", ContentHash: "d2bcfa5cc2ffdc0b89a9f144b574768701e316ee1dd2e62e21713d25a2e527f0", EffectiveAt: time.Date(2026, 8, 9, 0, 0, 0, 0, time.UTC),
			},
		},
	}
}

func legalDocumentKey(documentType domain.LegalDocumentType, version string) string {
	return string(documentType) + ":" + version
}

func (m *MockRepository) ListPublishedLegalDocuments() []domain.LegalDocument {
	documents := make([]domain.LegalDocument, 0, len(m.LegalDocuments))
	for _, document := range m.LegalDocuments {
		documents = append(documents, document)
	}
	sort.Slice(documents, func(i, j int) bool { return documents[i].DocumentType < documents[j].DocumentType })
	return documents
}

func (m *MockRepository) GetLegalDocument(documentType domain.LegalDocumentType, version string) (domain.LegalDocument, bool) {
	document, ok := m.LegalDocuments[legalDocumentKey(documentType, version)]
	return document, ok
}

func (m *MockRepository) SaveLegalAcceptance(acceptance domain.LegalAcceptance) error {
	m.LegalAcceptances = append(m.LegalAcceptances, acceptance)
	return nil
}

func (m *MockRepository) ListUserLegalAcceptances(userID string) []domain.LegalAcceptance {
	acceptances := make([]domain.LegalAcceptance, 0)
	for _, acceptance := range m.LegalAcceptances {
		if acceptance.UserID == userID {
			acceptances = append(acceptances, acceptance)
		}
	}
	return acceptances
}

func (m *MockRepository) GetUser(id string) (domain.User, bool) { u, ok := m.Users[id]; return u, ok }
func (m *MockRepository) GetUserByEmail(email string) (domain.User, bool) {
	for _, u := range m.Users {
		if u.Email == email {
			return u, true
		}
	}
	return domain.User{}, false
}
func (m *MockRepository) GetUserByUsername(username string) (domain.User, bool) {
	for _, u := range m.Users {
		if u.Username == username {
			return u, true
		}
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
	for _, u := range m.Users {
		list = append(list, u)
	}
	sort.Slice(list, func(i, j int) bool { return list[i].ID < list[j].ID })
	return list
}
func (m *MockRepository) ListRankings(limit int) []domain.RankingEntry {
	if limit <= 0 {
		limit = 20
	}
	var entries []domain.RankingEntry
	for _, u := range m.Users {
		if !u.IsActive {
			continue
		}
		entries = append(entries, domain.RankingEntry{
			UserID: u.ID, Name: u.Name, Username: u.Username,
			AvatarPreset: u.AvatarPreset, Level: u.Level,
			Streak: u.Streak, GlobalXP: u.GlobalXP, Badge: u.EquippedBadge,
		})
	}
	sort.Slice(entries, func(i, j int) bool { return entries[i].GlobalXP > entries[j].GlobalXP })
	for i := range entries {
		entries[i].Rank = i + 1
	}
	if limit < len(entries) {
		entries = entries[:limit]
	}
	return entries
}
func (m *MockRepository) HardDeleteUser(id string) (bool, error) {
	if _, exists := m.Users[id]; !exists { return false, nil }
	delete(m.Users, id)
	return true, nil
}

func (m *MockRepository) Authenticate(email, password string) (domain.User, bool) {
	u, ok := m.GetUserByEmail(email)
	return u, ok
}
func (m *MockRepository) SavePasswordResetToken(token string, userID string, duration time.Duration) {
	m.passwordResetTokens[token] = passwordResetEntry{userID: userID, expiresAt: time.Now().Add(duration)}
}
func (m *MockRepository) ConsumePasswordResetToken(token string) (string, bool) {
	entry, ok := m.passwordResetTokens[token]
	if !ok || time.Now().After(entry.expiresAt) {
		return "", false
	}
	delete(m.passwordResetTokens, token)
	return entry.userID, true
}
func (m *MockRepository) RegisterExecutionAttempt(userID string, now time.Time, window time.Duration, maxEvents int) (bool, time.Duration, int) {
	return true, 0, 0
}
func (m *MockRepository) ConsumeExecutionCredit(userID string, maxCredits, refillAmount int, refillEvery time.Duration) (domain.User, bool, bool) {
	return m.Users[userID], true, true
}
func (m *MockRepository) CheckRateLimit(key string, limit int, window time.Duration) (bool, time.Duration, error) {
	return true, 0, nil
}
func (m *MockRepository) BlacklistToken(tokenID string, duration time.Duration) {
	m.Blacklist[tokenID] = true
}
func (m *MockRepository) IsTokenBlacklisted(tokenID string) bool             { return m.Blacklist[tokenID] }
func (m *MockRepository) GetAuthRateLimitConfig() domain.AuthRateLimitConfig { return m.AuthConfig }
func (m *MockRepository) SetAuthRateLimitConfig(config domain.AuthRateLimitConfig) {
	m.AuthConfig = config
}
func (m *MockRepository) RecordPasswordChanged(userID string) {
	m.passwordChanged[userID] = time.Now().Unix()
}
func (m *MockRepository) GetPasswordChangedUnix(userID string) int64 {
	return m.passwordChanged[userID]
}

func (m *MockRepository) ListLearningPaths(offset, limit int) ([]domain.LearningPath, int) {
	var all []domain.LearningPath
	for _, lp := range m.LearningPaths {
		all = append(all, lp)
	}
	sort.Slice(all, func(i, j int) bool { return all[i].ID < all[j].ID })
	if offset >= len(all) {
		return nil, len(all)
	}
	end := offset + limit
	if end > len(all) {
		end = len(all)
	}
	return all[offset:end], len(all)
}
func (m *MockRepository) GetLearningPath(id string) (domain.LearningPath, bool) {
	lp, ok := m.LearningPaths[id]
	return lp, ok
}
func (m *MockRepository) UpsertLearningPath(lp domain.LearningPath) { m.LearningPaths[lp.ID] = lp }
func (m *MockRepository) DeleteLearningPath(id string) error {
	_, ok := m.LearningPaths[id]
	if !ok {
		return fmt.Errorf("not found")
	}
	delete(m.LearningPaths, id)
	return nil
}
func (m *MockRepository) ArchiveMissingCourses(validIDs []string) error {
	// The in-memory model does not track persisted course status. Keeping this
	// a no-op preserves the repository contract for unit tests.
	return nil
}
func (m *MockRepository) ListGuidedCourses(offset, limit int) ([]domain.GuidedCourse, int) {
	var all []domain.GuidedCourse
	for _, gc := range m.GuidedCourses {
		all = append(all, gc)
	}
	sort.Slice(all, func(i, j int) bool { return all[i].ID < all[j].ID })
	if offset >= len(all) {
		return nil, len(all)
	}
	end := offset + limit
	if end > len(all) {
		end = len(all)
	}
	return all[offset:end], len(all)
}
func (m *MockRepository) GetGuidedCourse(id string) (domain.GuidedCourse, bool) {
	gc, ok := m.GuidedCourses[id]
	return gc, ok
}
func (m *MockRepository) UpsertGuidedCourse(gc domain.GuidedCourse) { m.GuidedCourses[gc.ID] = gc }
func (m *MockRepository) SyncApprovedCourse(lp domain.LearningPath, gc domain.GuidedCourse, modules []domain.Module, lessons []domain.Lesson, contents []domain.ContentItem) error {
	return nil
}
func (m *MockRepository) DeleteGuidedCourse(id string) bool                     { return true }
func (m *MockRepository) GetModule(id string) (domain.Module, bool)             { return domain.Module{}, false }
func (m *MockRepository) ListModulesByLearningPath(lpID string) []domain.Module { return nil }
func (m *MockRepository) UpsertModule(mod domain.Module)                        {}
func (m *MockRepository) DeleteModule(id string) bool                           { return true }
func (m *MockRepository) GetLesson(id string) (domain.Lesson, bool)             { return domain.Lesson{}, false }
func (m *MockRepository) UpsertLesson(l domain.Lesson)                          {}
func (m *MockRepository) DeleteLesson(id string) bool                           { return true }
func (m *MockRepository) GetContent(id string) (domain.ContentItem, bool) {
	return domain.ContentItem{}, false
}
func (m *MockRepository) UpsertContent(c domain.ContentItem)                 {}
func (m *MockRepository) DeleteContent(id string) bool                       { return true }
func (m *MockRepository) GetXPConfig() domain.XPConfig                       { return m.XPConfig }
func (m *MockRepository) UpdateXPConfig(config domain.XPConfig)              {}
func (m *MockRepository) SetXPConfig(config domain.XPConfig)                 {}
func (m *MockRepository) ResolvePathDomainByContent(contentID string) string { return "compilers" }

func (m *MockRepository) GetProgress(userID string) domain.Progress {
	if p, ok := m.ProgressStore[userID]; ok {
		return p
	}
	return domain.Progress{
		UserID:           userID,
		CompletedLessons: make(map[string]bool),
		CompletedContent: make(map[string]int),
	}
}
func (m *MockRepository) SaveProgress(progress domain.Progress) {
	if m.ProgressStore == nil {
		m.ProgressStore = make(map[string]domain.Progress)
	}
	m.ProgressStore[progress.UserID] = progress
}
func (m *MockRepository) GetCourseProgress(userID, courseID string) (domain.CourseProgress, bool) {
	key := userID + ":" + courseID
	p, ok := m.CourseProgress[key]
	return p, ok
}
func (m *MockRepository) SaveCourseProgress(progress domain.CourseProgress) {
	key := progress.UserID + ":" + progress.CourseID
	m.CourseProgress[key] = progress
}
func (m *MockRepository) ListCourseProgressByUser(userID string) []domain.CourseProgress {
	var list []domain.CourseProgress
	for _, p := range m.CourseProgress {
		if p.UserID == userID {
			list = append(list, p)
		}
	}
	return list
}
func (m *MockRepository) GetLearningProfileRaw(userID string) domain.LearningProfileRaw {
	return domain.LearningProfileRaw{}
}
func (m *MockRepository) GetCourseEnrollment(userID, courseID string) (domain.CourseEnrollment, bool) {
	e, ok := m.Enrollments[userID+":"+courseID]
	return e, ok
}
func (m *MockRepository) EnrollInCourse(userID, courseID string) domain.CourseEnrollment {
	e := domain.CourseEnrollment{UserID: userID, CourseID: courseID, Status: "enrolled", CreatedAt: time.Now()}
	m.Enrollments[userID+":"+courseID] = e
	return e
}
func (m *MockRepository) MarkCourseCompleted(userID, courseID string) (domain.CourseEnrollment, bool) {
	e, ok := m.Enrollments[userID+":"+courseID]
	if !ok {
		return domain.CourseEnrollment{}, false
	}
	e.Status = "completed"
	m.Enrollments[userID+":"+courseID] = e
	return e, true
}

func (m *MockRepository) ListPosts(includeHidden bool, search string) []domain.CommunityPost {
	return nil
}
func (m *MockRepository) GetPost(id string) (domain.CommunityPost, bool) {
	p, ok := m.Posts[id]
	return p, ok
}
func (m *MockRepository) AddPost(post domain.CommunityPost) domain.CommunityPost {
	m.Posts[post.ID] = post
	return post
}
func (m *MockRepository) HidePost(id string) bool {
	if p, ok := m.Posts[id]; ok {
		p.Hidden = true
		m.Posts[id] = p
		return true
	}
	return false
}
func (m *MockRepository) ListPostReplies(postID string) []domain.CommunityReply { return nil }
func (m *MockRepository) AddPostReply(reply domain.CommunityReply) (domain.CommunityReply, bool) {
	if reply.ID == "" {
		reply.ID = fmt.Sprintf("reply-%d", len(m.Replies)+1)
	}
	m.Replies[reply.ID] = reply
	return reply, true
}
func (m *MockRepository) GetReply(id string) (domain.CommunityReply, bool) {
	r, ok := m.Replies[id]
	return r, ok
}
func (m *MockRepository) UpdatePostReply(reply domain.CommunityReply) bool {
	if _, ok := m.Replies[reply.ID]; ok {
		m.Replies[reply.ID] = reply
		return true
	}
	return false
}
func (m *MockRepository) AddPostReport(report domain.CommunityReport) (domain.CommunityReport, bool) {
	if m.PostReports == nil {
		m.PostReports = make(map[string][]domain.CommunityReport)
	}
	if report.ID == "" {
		report.ID = report.PostID + "-" + report.ReporterID
	}
	m.PostReports[report.PostID] = append(m.PostReports[report.PostID], report)
	return report, true
}
func (m *MockRepository) ListPostReports(status string) []domain.CommunityReport {
	var result []domain.CommunityReport
	for _, reports := range m.PostReports {
		for _, r := range reports {
			if status == "" || status == "all" || r.Status == status {
				result = append(result, r)
			}
		}
	}
	return result
}
func (m *MockRepository) GetPostReport(id string) (domain.CommunityReport, bool) {
	for _, reports := range m.PostReports {
		for _, r := range reports {
			if r.ID == id {
				return r, true
			}
		}
	}
	return domain.CommunityReport{}, false
}
func (m *MockRepository) UpdatePostReport(report domain.CommunityReport) bool {
	for postID, reports := range m.PostReports {
		for i, r := range reports {
			if r.ID == report.ID {
				m.PostReports[postID][i] = report
				return true
			}
		}
	}
	return false
}

func (m *MockRepository) ListShopItems() []domain.ShopItem {
	if m.ShopItems == nil {
		return []domain.ShopItem{{ID: "badge-bootcamp", Kind: "badge", Name: "Bootcamp", XPPrice: 0}}
	}
	return m.ShopItems
}
func (m *MockRepository) UnlockShopItem(userID, itemID string) (domain.User, error) {
	return m.Users[userID], nil
}
func (m *MockRepository) EquipShopItem(userID, itemID string) (domain.User, error) {
	return m.Users[userID], nil
}

func (m *MockRepository) ListSessions(courseID, status string) []domain.MentoringSession {
	var result []domain.MentoringSession
	for _, s := range m.Sessions {
		if (courseID == "" || s.CourseID == courseID) && (status == "" || string(s.Status) == status) {
			result = append(result, s)
		}
	}
	return result
}
func (m *MockRepository) GetSession(id string) (domain.MentoringSession, bool) {
	s, ok := m.Sessions[id]
	return s, ok
}
func (m *MockRepository) UpsertSession(session domain.MentoringSession) {
	m.Sessions[session.ID] = session
}
func (m *MockRepository) DeleteSession(id string) bool {
	_, ok := m.Sessions[id]
	delete(m.Sessions, id)
	return ok
}
func (m *MockRepository) BookSession(userID, sessionID string) error               { return nil }
func (m *MockRepository) ListUserBookings(userID string) []domain.MentoringSession { return nil }

func (m *MockRepository) GetCourseMetadata(courseID string) (domain.CourseMetadata, bool) {
	return domain.CourseMetadata{}, false
}
func (m *MockRepository) UpsertCourseMetadata(metadata domain.CourseMetadata) {}
func (m *MockRepository) ListCourseReviews(courseID string, limit int) []domain.CourseReview {
	var result []domain.CourseReview
	for _, r := range m.CourseReviews {
		if r.CourseID == courseID {
			result = append(result, r)
		}
	}
	if limit > 0 && len(result) > limit {
		result = result[:limit]
	}
	return result
}
func (m *MockRepository) UpsertCourseReview(review domain.CourseReview) domain.CourseReview {
	if m.CourseReviews == nil {
		m.CourseReviews = make(map[string]domain.CourseReview)
	}
	for i, existing := range m.CourseReviews {
		if existing.CourseID == review.CourseID && existing.UserID == review.UserID {
			review.ID = existing.ID
			m.CourseReviews[i] = review
			return review
		}
	}
	review.ID = "cr-" + review.UserID + "-" + review.CourseID
	key := review.ID
	m.CourseReviews[key] = review
	return review
}
func (m *MockRepository) AddAuditLog(log domain.AuditLog)  { m.AuditLogs = append(m.AuditLogs, log) }
func (m *MockRepository) ListAuditLogs() []domain.AuditLog { return m.AuditLogs }
func (m *MockRepository) ExistsAuditAction(userID, action, entity, entityID string) bool {
	for _, l := range m.AuditLogs {
		if l.ActorID != userID {
			continue
		}
		if l.Action != action {
			continue
		}
		if entity != "" && l.Entity != entity {
			continue
		}
		if entityID != "" && l.EntityID != entityID {
			continue
		}
		return true
	}
	return false
}
func (m *MockRepository) CountCourseReviews(courseID string) int {
	count := 0
	for _, r := range m.CourseReviews {
		if r.CourseID == courseID {
			count++
		}
	}
	return count
}
func (m *MockRepository) InvalidateRankingsCache() {}

func (m *MockRepository) CountAuditActions(userID, action, entity, entityID string, since time.Time) int {
	count := 0
	for _, l := range m.AuditLogs {
		if l.ActorID != userID {
			continue
		}
		if l.Action != action {
			continue
		}
		if entity != "" && l.Entity != entity {
			continue
		}
		if entityID != "" && l.EntityID != entityID {
			continue
		}
		if !since.IsZero() && l.CreatedAt.Before(since) {
			continue
		}
		count++
	}
	return count
}
func (m *MockRepository) CountMetrics() map[string]int { return nil }

func (m *MockRepository) GetContentCatalog() ([]byte, bool)    { return m.Catalog, true }
func (m *MockRepository) ReplaceContentCatalog(payload []byte) { m.Catalog = payload }
func (m *MockRepository) AppendContentCatalogVersion(actorID string, payload []byte) {
	v := domain.ContentCatalogVersion{Version: len(m.CatalogVersions) + 1, ActorID: actorID, CreatedAt: time.Now(), Payload: payload}
	m.CatalogVersions = append(m.CatalogVersions, v)
	m.CatalogState.LatestVersion = v.Version
}
func (m *MockRepository) GetContentCatalogState() domain.ContentCatalogState { return m.CatalogState }
func (m *MockRepository) SetPublishedContentCatalogVersion(version int) bool {
	m.CatalogState.PublishedVersion = version
	return true
}
func (m *MockRepository) ListContentCatalogVersions(limit int) []domain.ContentCatalogVersion {
	return nil
}
func (m *MockRepository) GetContentCatalogVersion(version int) (domain.ContentCatalogVersion, bool) {
	for _, v := range m.CatalogVersions {
		if v.Version == version {
			return v, true
		}
	}
	return domain.ContentCatalogVersion{}, false
}

func (m *MockRepository) CreateProposal(p domain.ContentProposal) domain.ContentProposal {
	m.Proposals[p.ID] = p
	return p
}
func (m *MockRepository) GetProposal(id string) (domain.ContentProposal, bool) {
	p, ok := m.Proposals[id]
	return p, ok
}
func (m *MockRepository) UpdateProposal(proposal domain.ContentProposal) bool {
	if _, ok := m.Proposals[proposal.ID]; !ok {
		return false
	}
	m.Proposals[proposal.ID] = proposal
	return true
}
func (m *MockRepository) ListProposals(status string) []domain.ContentProposal {
	var result []domain.ContentProposal
	for _, p := range m.Proposals {
		if status == "all" || string(p.Status) == status {
			result = append(result, p)
		}
	}
	sort.Slice(result, func(i, j int) bool { return result[i].CreatedAt.Before(result[j].CreatedAt) })
	return result
}
func (m *MockRepository) ListProposalsByAuthor(authorID, status string) []domain.ContentProposal {
	var result []domain.ContentProposal
	for _, p := range m.Proposals {
		if p.AuthorID != authorID {
			continue
		}
		if status == "all" || string(p.Status) == status {
			result = append(result, p)
		}
	}
	return result
}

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
func (m *MockRepository) GetRefundCount(userID string) (int, error)  { return 0, nil }
func (m *MockRepository) SetRefundLock(paymentID string) bool        { return true }
func (m *MockRepository) HasRefundLock(paymentID string) bool        { return false }
func (m *MockRepository) SetRefundEligibilityCache(paymentID string, resultJSON string, ttl time.Duration) {
}
func (m *MockRepository) GetRefundEligibilityCache(paymentID string) (string, bool)     { return "", false }
func (m *MockRepository) RecordClientError(userID string, err domain.AuditLog) error    { return nil }
func (m *MockRepository) RecordMonitorLoginAttempt(userID, outcome, reason string)      {}
func (m *MockRepository) GetMonthlyRevenue(since time.Time) []domain.MonthlyAggregation { return nil }
func (m *MockRepository) GetMonthlyUserRegistrations(since time.Time) []domain.MonthlyCount {
	return nil
}
func (m *MockRepository) GetPlanDistribution() map[string]int                        { return nil }
func (m *MockRepository) GetPaymentSummaryByStatus() map[string]int                  { return nil }
func (m *MockRepository) GetMentoringSessionStats() (total int, avgFillRate float64) { return 0, 0.0 }
func (m *MockRepository) ListAuditLogsByAction(action string, since time.Time, limit int) []domain.AuditLog {
	return nil
}
func (m *MockRepository) CountActiveUsers(since time.Time) int { return 0 }
func (m *MockRepository) CountActiveUsersByPeriod(since time.Time) []domain.DailyActiveUser {
	return nil
}
func (m *MockRepository) CountExpiredPlans() int                                  { return 0 }
func (m *MockRepository) CountPaidUsers() int                                     { return 0 }
func (m *MockRepository) GetCourseEnrollmentStats() []domain.CourseEnrollmentStat { return nil }
func (m *MockRepository) CountClientErrorsByRoute(since time.Time) []domain.RouteErrorStat {
	return nil
}
func (m *MockRepository) GetMonthlyCosts() domain.MonthlyCostsConfig {
	return domain.MonthlyCostsConfig{}
}
func (m *MockRepository) SetMonthlyCosts(config domain.MonthlyCostsConfig) {}

// Session Polls

func (m *MockRepository) CreatePoll(poll domain.SessionPoll, options []domain.SessionPollOption) (domain.SessionPoll, error) {
	poll.PollID = fmt.Sprintf("poll-%d", len(m.Polls)+1)
	poll.CreatedAt = time.Now()
	for i := range options {
		options[i].PollID = poll.PollID
		options[i].OptionID = fmt.Sprintf("opt-%d", len(m.PollVotes)+i+1)
	}
	m.Polls[poll.PollID] = poll
	m.PollOptions[poll.PollID] = options
	return poll, nil
}

func (m *MockRepository) GetPollBySession(sessionID string) (domain.SessionPollWithOptions, bool) {
	for _, p := range m.Polls {
		if p.SessionID == sessionID {
			opts := m.PollOptions[p.PollID]
			if opts == nil {
				opts = []domain.SessionPollOption{}
			}
			// compute vote tallies per option
			totalVotes := 0
			for i, o := range opts {
				for _, v := range m.PollVotes[o.OptionID] {
					opts[i].VoteCount++
					opts[i].WeightedSum += v.Weight
					totalVotes++
				}
			}
			return domain.SessionPollWithOptions{
				SessionPoll: p,
				Options:     opts,
				TotalVotes:  totalVotes,
			}, true
		}
	}
	return domain.SessionPollWithOptions{}, false
}

func (m *MockRepository) GetPoll(pollID string) (domain.SessionPoll, bool) {
	p, ok := m.Polls[pollID]
	return p, ok
}

func (m *MockRepository) CastVote(optionID, userID string, weight int) error {
	for _, optionList := range m.PollVotes {
		for _, v := range optionList {
			if v.UserID == userID {
				return fmt.Errorf("user already voted")
			}
		}
	}
	m.PollVotes[optionID] = append(m.PollVotes[optionID], domain.SessionPollVote{
		OptionID:  optionID,
		UserID:    userID,
		Weight:    weight,
		CreatedAt: time.Now(),
	})
	return nil
}

func (m *MockRepository) GetUserVoteInPoll(userID, pollID string) (string, bool) {
	opts := m.PollOptions[pollID]
	for _, o := range opts {
		for _, v := range m.PollVotes[o.OptionID] {
			if v.UserID == userID {
				return o.OptionID, true
			}
		}
	}
	return "", false
}

func (m *MockRepository) ResolvePoll(pollID string, resolvedAt time.Time) error {
	if p, ok := m.Polls[pollID]; ok {
		p.Status = domain.PollStatusResolved
		p.ResolvedAt = &resolvedAt
		m.Polls[pollID] = p
	}
	return nil
}

func (m *MockRepository) CancelPoll(pollID string) error {
	if p, ok := m.Polls[pollID]; ok {
		p.Status = domain.PollStatusCancelled
		m.Polls[pollID] = p
	}
	return nil
}

func (m *MockRepository) CountPollVotesByOption(pollID string) (map[string][2]int, int) {
	result := make(map[string][2]int)
	total := 0
	for _, o := range m.PollOptions[pollID] {
		votes := 0
		weighted := 0
		for _, v := range m.PollVotes[o.OptionID] {
			votes++
			weighted += v.Weight
		}
		result[o.OptionID] = [2]int{votes, weighted}
		total += votes
	}
	return result, total
}

func (m *MockRepository) GetOptionReachedCountAt(optionID string, targetCount int) (time.Time, bool) {
	votes := m.PollVotes[optionID]
	if len(votes) < targetCount {
		return time.Time{}, false
	}
	return votes[targetCount-1].CreatedAt, true
}

// OpenBadges

func (m *MockRepository) ListBadgeClasses() []domain.BadgeClass {
	var list []domain.BadgeClass
	for _, bc := range m.BadgeClasses {
		list = append(list, bc)
	}
	return list
}

func (m *MockRepository) GetBadgeClass(id string) (domain.BadgeClass, bool) {
	bc, ok := m.BadgeClasses[id]
	return bc, ok
}

func (m *MockRepository) GetBadgeClassByCourse(courseID string) (domain.BadgeClass, bool) {
	for _, bc := range m.BadgeClasses {
		if bc.CourseID == courseID {
			return bc, true
		}
	}
	return domain.BadgeClass{}, false
}

func (m *MockRepository) CreateBadgeClass(bc domain.BadgeClass) domain.BadgeClass {
	bc.CreatedAt = time.Now()
	m.BadgeClasses[bc.ID] = bc
	return bc
}

func (m *MockRepository) CreateBadgeAssertion(a domain.BadgeAssertion) (domain.BadgeAssertion, error) {
	a.ID = fmt.Sprintf("assert-%d", len(m.BadgeAssertions)+1)
	a.IssuedOn = time.Now()
	a.CreatedAt = time.Now()
	m.BadgeAssertions[a.ID] = a
	return a, nil
}

func (m *MockRepository) GetBadgeAssertion(id string) (domain.BadgeAssertion, bool) {
	a, ok := m.BadgeAssertions[id]
	return a, ok
}

func (m *MockRepository) ListUserBadgeAssertions(userID string) []domain.BadgeAssertion {
	var list []domain.BadgeAssertion
	for _, a := range m.BadgeAssertions {
		if a.UserID == userID {
			if bc, ok := m.BadgeClasses[a.BadgeClassID]; ok {
				a.BadgeClass = &bc
			}
			list = append(list, a)
		}
	}
	return list
}

func (m *MockRepository) HasBadgeAssertion(userID, badgeClassID string) bool {
	for _, a := range m.BadgeAssertions {
		if a.UserID == userID && a.BadgeClassID == badgeClassID {
			return true
		}
	}
	return false
}

func (m *MockRepository) GetLabCatalog() []domain.LabChallenge {
	return m.LabCatalog
}

func (m *MockRepository) SaveLabCatalog(catalog []domain.LabChallenge) error {
	m.LabCatalog = catalog
	return nil
}

func (m *MockRepository) GetUserLabUnlocks(userID string) []domain.UserLabUnlock {
	return m.LabUnlocks[userID]
}

func (m *MockRepository) SaveUserLabUnlock(unlock domain.UserLabUnlock) error {
	m.LabUnlocks[unlock.UserID] = append(m.LabUnlocks[unlock.UserID], unlock)
	return nil
}
