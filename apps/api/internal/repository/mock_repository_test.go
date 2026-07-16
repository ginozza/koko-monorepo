package repository

import (
	"encoding/json"
	"testing"
	"time"

	"koko/api/internal/domain"
)

func TestMockRepoUserCRUD(t *testing.T) {
	r := NewMockRepository()
	u := domain.User{ID: "u1", Name: "Test", Username: "testuser", Email: "test@test.com", Role: "learner", Plan: "base", IsActive: true}
	r.Users["u1"] = u

	found, ok := r.GetUser("u1")
	if !ok || found.ID != "u1" { t.Error("GetUser failed") }
	byEmail, ok := r.GetUserByEmail("test@test.com")
	if !ok || byEmail.ID != "u1" { t.Error("GetUserByEmail failed") }
	byUsername, ok := r.GetUserByUsername("testuser")
	if !ok || byUsername.ID != "u1" { t.Error("GetUserByUsername failed") }
	_, ok = r.GetUserByEmail("nonexistent@test.com")
	if ok { t.Error("should not find nonexistent email") }
}

func TestMockRepoLearningPathsCRUD(t *testing.T) {
	r := NewMockRepository()
	r.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Slug: "cs", Domain: "cs", Title: "CS", Level: "beginner", ModuleIDs: []string{"m1"}})
	r.UpsertLearningPath(domain.LearningPath{ID: "lp-2", Slug: "math", Domain: "math", Title: "Math", Level: "advanced"})

	lp, ok := r.GetLearningPath("lp-1")
	if !ok { t.Fatal("GetLearningPath failed") }
	if lp.ModuleIDs == nil || len(lp.ModuleIDs) != 1 { t.Error("module IDs not stored") }

	items, total := r.ListLearningPaths(0, 1)
	if total != 2 { t.Errorf("total: expected 2, got %d", total) }
	if len(items) != 1 { t.Errorf("limit=1: expected 1, got %d", len(items)) }
	if items[0].ID != "lp-1" { t.Error("sort order wrong") }

	items2, _ := r.ListLearningPaths(1, 1)
	if len(items2) != 1 || items2[0].ID != "lp-2" { t.Error("offset=1 failed") }

	items3, total3 := r.ListLearningPaths(10, 10)
	if total3 != 2 { t.Error("total should still be 2") }
	if len(items3) != 0 { t.Error("should be empty beyond range") }

	if r.DeleteLearningPath("lp-1") != nil { t.Error("delete should succeed") }
	if r.DeleteLearningPath("lp-1") == nil { t.Error("second delete should fail") }
	_, total4 := r.ListLearningPaths(0, 10)
	if total4 != 1 { t.Errorf("after delete: expected 1, got %d", total4) }
}

func TestMockRepoGuidedCourses(t *testing.T) {
	r := NewMockRepository()
	r.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", Title: "GC1", RequiresPlan: "base", ModuleIDs: []string{"m1", "m2"}})
	r.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-2", LearningPathID: "lp-2", Title: "GC2", RequiresPlan: "guiado"})

	gc, ok := r.GetGuidedCourse("gc-1")
	if !ok { t.Fatal("GetGuidedCourse failed") }
	if len(gc.ModuleIDs) != 2 { t.Error("module IDs not stored") }

	items, total := r.ListGuidedCourses(0, 10)
	if total != 2 { t.Errorf("total: expected 2, got %d", total) }
	if len(items) != 2 { t.Error("expected 2 items") }

	items2, _ := r.ListGuidedCourses(0, 1)
	if len(items2) != 1 { t.Error("limit=1 failed") }
}

func TestMockRepoBadges(t *testing.T) {
	r := NewMockRepository()
	r.BadgeClasses["b-1"] = domain.BadgeClass{ID: "b-1", Name: "Test", CourseID: "gc-1"}
	if len(r.ListBadgeClasses()) != 1 { t.Error("ListBadgeClasses failed") }

	r.BadgeAssertions["a-1"] = domain.BadgeAssertion{ID: "a-1", UserID: "u-1", BadgeClassID: "b-1", IssuedOn: time.Now()}
	r.BadgeAssertions["a-2"] = domain.BadgeAssertion{ID: "a-2", UserID: "u-1", BadgeClassID: "b-1"}
	if len(r.ListUserBadgeAssertions("u-1")) != 2 { t.Error("ListUserBadgeAssertions failed") }
	if len(r.ListUserBadgeAssertions("u-2")) != 0 { t.Error("should be empty for u-2") }

	a, ok := r.GetBadgeAssertion("a-1")
	if !ok || a.ID != "a-1" { t.Error("GetBadgeAssertion failed") }
	if !r.HasBadgeAssertion("u-1", "b-1") { t.Error("HasBadgeAssertion failed") }
	if r.HasBadgeAssertion("u-2", "b-1") { t.Error("should not have badge") }
}

func TestMockRepoProposals(t *testing.T) {
	r := NewMockRepository()
	r.CreateProposal(domain.ContentProposal{ID: "p-1", AuthorID: "author", Title: "Prop 1", Target: "learning_path", Operation: "create", Status: "pending", CreatedAt: time.Now()})
	r.CreateProposal(domain.ContentProposal{ID: "p-2", AuthorID: "author", Title: "Prop 2", Target: "guided_course", Operation: "update", Status: "approved", CreatedAt: time.Now().Add(time.Hour)})

	if _, ok := r.GetProposal("p-1"); !ok { t.Error("GetProposal failed") }
	if len(r.ListProposals("all")) != 2 { t.Error("ListProposals all failed") }
	if len(r.ListProposals("pending")) != 1 { t.Error("ListProposals pending failed") }
	if len(r.ListProposalsByAuthor("author", "all")) != 2 { t.Error("ListProposalsByAuthor failed") }
	if !r.UpdateProposal(domain.ContentProposal{ID: "p-1", Status: "rejected"}) { t.Error("UpdateProposal failed") }
}

func TestMockRepoSessions(t *testing.T) {
	r := NewMockRepository()
	r.UpsertSession(domain.MentoringSession{ID: "ses-1", CourseID: "gc-1", MonitorID: "monitor", Title: "Session", Status: "scheduled"})
	if _, ok := r.GetSession("ses-1"); !ok { t.Error("GetSession failed") }
	if len(r.ListSessions("gc-1", "scheduled")) != 1 { t.Error("ListSessions failed") }
	r.DeleteSession("ses-1")
	if _, ok := r.GetSession("ses-1"); ok { t.Error("session should be deleted") }
}

func TestMockRepoEnrollments(t *testing.T) {
	r := NewMockRepository()
	e := r.EnrollInCourse("u-1", "gc-1")
	if e.Status != "enrolled" { t.Errorf("expected enrolled, got %s", e.Status) }
	if _, ok := r.GetCourseEnrollment("u-1", "gc-1"); !ok { t.Error("GetCourseEnrollment failed") }
	completed, ok := r.MarkCourseCompleted("u-1", "gc-1")
	if !ok || completed.Status != "completed" { t.Error("MarkCourseCompleted failed") }
}

func TestMockRepoPolls(t *testing.T) {
	r := NewMockRepository()
	poll := domain.SessionPoll{PollID: "poll-1", SessionID: "ses-1", Status: "open", CreatedAt: time.Now()}
	options := []domain.SessionPollOption{
		{OptionID: "opt-1", PollID: "poll-1", ScheduledAt: time.Now().Add(24 * time.Hour)},
		{OptionID: "opt-2", PollID: "poll-1", ScheduledAt: time.Now().Add(48 * time.Hour)},
	}
	if _, err := r.CreatePoll(poll, options); err != nil { t.Fatalf("CreatePoll failed: %v", err) }
	withOpts, ok := r.GetPollBySession("ses-1")
	if !ok || len(withOpts.Options) != 2 { t.Error("GetPollBySession failed") }
	if err := r.CastVote("opt-1", "u-1", 1); err != nil { t.Fatalf("CastVote failed: %v", err) }
	if err := r.CastVote("opt-1", "u-1", 1); err == nil { t.Error("should not allow duplicate vote") }
}

func TestMockRepoRankings(t *testing.T) {
	r := NewMockRepository()
	r.Users["u1"] = domain.User{ID: "u1", Name: "U1", Username: "u1", GlobalXP: 100, IsActive: true}
	r.Users["u2"] = domain.User{ID: "u2", Name: "U2", Username: "u2", GlobalXP: 200, IsActive: true}
	r.Users["u3"] = domain.User{ID: "u3", Name: "U3", Username: "u3", GlobalXP: 50, IsActive: false}
	rankings := r.ListRankings(10)
	if len(rankings) != 2 { t.Errorf("expected 2 active, got %d", len(rankings)) }
	if rankings[0].GlobalXP != 200 { t.Error("highest XP should be first") }
}

func TestMockRepoProgress(t *testing.T) {
	r := NewMockRepository()
	r.CourseProgress["u1:gc-1"] = domain.CourseProgress{UserID: "u1", CourseID: "gc-1", Completed: true, UpdatedAt: time.Now()}
	cp, ok := r.GetCourseProgress("u1", "gc-1")
	if !ok || !cp.Completed { t.Error("GetCourseProgress failed") }
}

func TestMockRepoPaymentEvents(t *testing.T) {
	r := NewMockRepository()
	r.PaymentEvents["pay-1"] = domain.PaymentEvent{ID: "pay-1", UserID: "u-1", AmountCOP: 1999, Status: "completed"}
	r.PaymentEvents["pay-2"] = domain.PaymentEvent{ID: "pay-2", UserID: "u-2", AmountCOP: 2999, Status: "pending"}
	if len(r.ListPaymentEvents()) != 2 { t.Error("ListPaymentEvents failed") }
	r.SetIdempotencyResult("key-1", "ok", time.Hour)
	result, ok := r.GetIdempotencyResult("key-1")
	if !ok || result != "ok" { t.Error("idempotency failed") }
}

func TestMockRepoShopItems(t *testing.T) {
	r := NewMockRepository()
	r.ShopItems = []domain.ShopItem{{ID: "item-1", Name: "Item 1", XPPrice: 100, Kind: "badge"}, {ID: "item-2", Name: "Item 2", XPPrice: 200, Kind: "avatar"}}
	if len(r.ListShopItems()) != 2 { t.Error("ListShopItems failed") }
}

func TestMockRepoAuth(t *testing.T) {
	r := NewMockRepository()
	r.SetAuthRateLimitConfig(domain.AuthRateLimitConfig{MaxEvents: 5, WindowSeconds: 600})
	if r.GetAuthRateLimitConfig().MaxEvents != 5 { t.Error("SetAuthRateLimitConfig failed") }
	r.BlacklistToken("token-1", time.Hour)
	if !r.IsTokenBlacklisted("token-1") { t.Error("token blacklist failed") }
	r.RecordPasswordChanged("u-1")
	if r.GetPasswordChangedUnix("u-1") == 0 { t.Error("password changed not recorded") }
}

func TestMockRepoBadgesExtended(t *testing.T) {
	r := NewMockRepository()
	// Seed a badge so lookup works
	r.BadgeClasses["bc-1"] = domain.BadgeClass{ID: "bc-1", Name: "Test Badge", CourseID: "any-course"}
	bc2, ok2 := r.GetBadgeClassByCourse("any-course")
	if !ok2 { t.Error("GetBadgeClassByCourse should return a badge") }
	if bc2.Name != "Test Badge" { t.Error("badge name should match") }
	newBC := r.CreateBadgeClass(domain.BadgeClass{ID: "bc-2", Name: "Custom"})
	if newBC.ID != "bc-2" { t.Error("CreateBadgeClass failed") }
	_ = r.HasBadgeAssertion("u1", "bc-1")
}

func TestMockRepoAuditLogs(t *testing.T) {
	r := NewMockRepository()
	r.AddAuditLog(domain.AuditLog{ID: "log-1", ActorID: "u1", Action: "test", Entity: "test", EntityID: "e1"})
	if len(r.ListAuditLogs()) != 1 { t.Error("ListAuditLogs failed") }
	r.AddAuditLog(domain.AuditLog{ID: "log-2", ActorID: "u2", Action: "test2", Entity: "test2", EntityID: "e2"})
	if len(r.ListAuditLogs()) != 2 { t.Error("ListAuditLogs should return all") }
}

func TestMockRepoContentCatalog(t *testing.T) {
	r := NewMockRepository()
	if _, ok := r.GetContentCatalog(); ok { t.Log("catalog may be empty") }
	if _, ok := r.GetContentCatalogVersion(1); ok { t.Log("version may not exist") }
	r.ReplaceContentCatalog(json.RawMessage(`[{"id":"c1"}]`))
	catalog, ok := r.GetContentCatalog()
	if !ok { t.Error("GetContentCatalog should return after setting") }
	_ = catalog
}

func TestMockRepoSessionsCRUD(t *testing.T) {
	r := NewMockRepository()
	r.UpsertSession(domain.MentoringSession{ID: "s-full", Title: "Test", PricePerSeat: 5000, Status: "upcoming", ScheduledAt: time.Now().Add(24 * time.Hour)})
	s, ok := r.GetSession("s-full")
	if !ok || s.PricePerSeat != 5000 { t.Error("PricePerSeat not persisted in mock") }
	_ = r.BookSession("u1", "s-full")
}

func TestMockRepoGetOptionReachedCountAt(t *testing.T) {
	r := NewMockRepository()
	// Simulate votes for an option
	r.CastVote("opt-reach", "u1", 1)
	time.Sleep(10 * time.Millisecond)
	r.CastVote("opt-reach", "u2", 1)
	ts, ok := r.GetOptionReachedCountAt("opt-reach", 2)
	if !ok { t.Error("should find timestamp for 2nd vote") }
	if ts.IsZero() { t.Error("timestamp should not be zero") }
}

func TestMockRepoCommunity(t *testing.T) {
	r := NewMockRepository()
	post := r.AddPost(domain.CommunityPost{ID: "cp-1", Title: "CP1", Body: "Body text here"})
	if post.ID != "cp-1" { t.Error("AddPost failed") }
	reply, ok := r.AddPostReply(domain.CommunityReply{PostID: "cp-1", Body: "Reply text"})
	if !ok || reply.Body != "Reply text" { t.Error("AddPostReply failed") }
	report, ok2 := r.AddPostReport(domain.CommunityReport{ID: "r-1", PostID: "cp-1", Reason: "spam"})
	if !ok2 || report.ID != "r-1" { t.Error("AddPostReport failed") }
}

func TestMockRepoSubscriptions(t *testing.T) {
	r := NewMockRepository()
	r.Users["u1"] = domain.User{ID: "u1", Plan: "pro"}
	u, ok := r.GetUser("u1")
	if !ok || u.Plan != "pro" { t.Error("GetUser plan check failed") }
}
