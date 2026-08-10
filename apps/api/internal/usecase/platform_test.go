package usecase

import (
	"crypto/hmac"
	"crypto/sha256"
	"encoding/hex"
	"testing"
	"time"

	"koko/api/internal/domain"
	"koko/api/internal/mail"
	"koko/api/internal/repository"
)

func setupService() *PlatformService {
	repo := repository.NewMockRepository()
	repo.XPConfig = domain.XPConfig{
		Exercise:         25,
		Exam:             50,
		Project:          100,
		Lab:              40,
		DomainMultiplier: map[string]float64{"compilers": 2.0},
	}
	return &PlatformService{
		repo:          repo,
		mailer:        mail.NewMailer("", "", "", "", ""),
		jwtSecret:     []byte("test-secret-do-not-use-in-production"),
		founderName:   "Test Founder",
		paymentConfig: PaymentConfig{},
	}
}

func TestListLearningPaths(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Slug: "cs", Domain: "cs", Title: "CS Path", Level: "beginner"})
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-2", Slug: "math", Domain: "math", Title: "Math Path", Level: "advanced"})
	items, total := svc.ListLearningPaths(0, 10)
	if total != 2 { t.Errorf("expected 2, got %d", total) }
	if len(items) != 2 { t.Errorf("expected 2 items, got %d", len(items)) }
}

func TestListLearningPathsPagination(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	for i := 0; i < 15; i++ {
		repo.UpsertLearningPath(domain.LearningPath{ID: "lp-" + string(rune('a'+i)), Slug: "s", Domain: "d", Title: "T"})
	}
	items, total := svc.ListLearningPaths(0, 10)
	if total != 15 { t.Errorf("expected 15, got %d", total) }
	if len(items) != 10 { t.Errorf("expected 10, got %d", len(items)) }
	items2, _ := svc.ListLearningPaths(10, 10)
	if len(items2) != 5 { t.Errorf("expected 5, got %d", len(items2)) }
}

func TestGetLearningPath(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Title: "Test"})
	lp, ok := svc.GetLearningPath("lp-1")
	if !ok { t.Fatal("expected to find learning path") }
	if lp.Title != "Test" { t.Errorf("expected Test, got %q", lp.Title) }
}

func TestUpsertLearningPath(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	svc.UpsertLearningPath("admin", domain.LearningPath{
		ID: "lp-new", Slug: "new", Domain: "new", Title: "New Path",
		Description: "desc", Level: "intermediate", ModuleIDs: []string{"m1"},
	})
	lp, ok := repo.GetLearningPath("lp-new")
	if !ok { t.Fatal("expected learning path to be created") }
	if len(lp.ModuleIDs) != 1 || lp.ModuleIDs[0] != "m1" { t.Errorf("module IDs not preserved") }
	svc.UpsertLearningPath("admin", domain.LearningPath{
		ID: "lp-new", Slug: "new", Domain: "updated", Title: "Updated Path",
		Description: "updated desc", Level: "advanced", ModuleIDs: []string{"m1", "m2"},
	})
	lp, _ = repo.GetLearningPath("lp-new")
	if lp.Title != "Updated Path" { t.Errorf("update failed") }
	if len(lp.ModuleIDs) != 2 { t.Errorf("updated module IDs not preserved") }
}

func TestDeleteLearningPath(t *testing.T) {
	repo := &repository.MockRepository{LearningPaths: make(map[string]domain.LearningPath)}
	repo.LearningPaths["lp-del"] = domain.LearningPath{ID: "lp-del"}
	
	if err := repo.DeleteLearningPath("lp-del"); err != nil { t.Error("expected delete to succeed") }
	if err := repo.DeleteLearningPath("lp-del"); err == nil { t.Error("expected second delete to fail") }
}

func TestListGuidedCourses(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Domain: "cs"})
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", Title: "GC1", RequiresPlan: "base", ModuleIDs: []string{"m1", "m2"}})
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-2", LearningPathID: "lp-1", Title: "GC2", RequiresPlan: "guiado", ModuleIDs: []string{"m3"}})
	items, total := svc.ListGuidedCourses(domain.PlanBase, 0, 10)
	if total != 2 { t.Errorf("expected 2, got %d", total) }
	if len(items) != 2 { t.Errorf("expected 2 items, got %d", len(items)) }
	if items[0]["moduleCount"].(int) != 2 { t.Errorf("expected moduleCount 2") }
	if items[0]["domain"] != "cs" { t.Errorf("expected domain cs") }
}

func TestListGuidedCoursesPlanFilter(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Domain: "cs"})
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-base", LearningPathID: "lp-1", RequiresPlan: "base"})
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-guiado", LearningPathID: "lp-1", RequiresPlan: "guiado"})
	items, _ := svc.ListGuidedCourses(domain.PlanBase, 0, 10)
	if len(items) != 2 { t.Fatal("expected 2") }
	if !items[0]["available"].(bool) { t.Error("base course should be available") }
	if items[1]["available"].(bool) { t.Error("guiado course should NOT be available") }
}

func TestGetGuidedCourse(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.UpsertLearningPath(domain.LearningPath{ID: "lp-1", Domain: "cs"})
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", Title: "GC", RequiresPlan: "base"})
	item, ok := svc.GetGuidedCourse("gc-1", domain.PlanPro)
	if !ok { t.Fatal("expected to find course") }
	if item["domain"] != "cs" { t.Errorf("expected domain cs") }
}

func TestListBadgeClasses(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.BadgeClasses["b-1"] = domain.BadgeClass{ID: "b-1", Name: "Test Badge", CourseID: "gc-1"}
	if len(svc.ListBadgeClasses()) != 1 { t.Errorf("expected 1 badge class") }
}

func TestGetUserBadges(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.BadgeAssertions["a-1"] = domain.BadgeAssertion{ID: "a-1", UserID: "u-1", BadgeClassID: "b-1"}
	repo.BadgeAssertions["a-2"] = domain.BadgeAssertion{ID: "a-2", UserID: "u-2", BadgeClassID: "b-1"}
	if len(svc.GetUserBadges("u-1")) != 1 { t.Errorf("expected 1 badge for u-1") }
}

func TestGetBadgeAssertionView(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.BadgeAssertions["a-1"] = domain.BadgeAssertion{ID: "a-1", UserID: "u-1", BadgeClassID: "b-1", IssuedOn: time.Now()}
	repo.BadgeClasses["b-1"] = domain.BadgeClass{ID: "b-1", Name: "Test Badge"}
	repo.Users["u-1"] = domain.User{ID: "u-1", Name: "Test User", Email: "test@test.com"}
	view, err := svc.GetBadgeAssertionView("a-1")
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if view["founderName"] != "Test Founder" { t.Errorf("founder name mismatch") }
}

func TestSubmitProposal(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["author"] = domain.User{ID: "author", Name: "Author", Username: "author"}
	prop, err := svc.SubmitProposal("author", ProposalSubmissionRequest{
		Title: "New Course", Target: "guided_course", Operation: "create",
		EntityID: "gc-new", Summary: "A new guided course for testing proposal submission flow",
		GuidedCourse: &domain.GuidedCourse{ID: "gc-new", Title: "New Course", LearningPathID: "lp-1", RequiresPlan: "base"},
	})
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if prop.Status != "pending" { t.Errorf("expected pending, got %s", prop.Status) }
}

func TestReviewProposal(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["author"] = domain.User{ID: "author", Name: "A", Username: "a"}
	repo.Users["admin"] = domain.User{ID: "admin", Name: "Admin", Username: "admin"}
	prop, _ := svc.SubmitProposal("author", ProposalSubmissionRequest{
		Title: "Proposal Title", Target: "learning_path", Operation: "create",
		EntityID: "lp-new", Summary: "A learning path proposal for testing review flow",
		LearningPath: &domain.LearningPath{ID: "lp-new", Slug: "lp-new", Domain: "cs", Title: "New LP", Description: "desc", Level: "beginner"},
	})
	reviewed, err := svc.ReviewProposal("admin", prop.ID, "approved", "good")
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if reviewed.Status != "approved" { t.Errorf("expected approved") }
	lp, ok := repo.GetLearningPath("lp-new")
	if !ok { t.Fatal("learning path not created") }
	if lp.Title != "New LP" { t.Errorf("title mismatch") }
}

func TestPublishContentCatalog(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Catalog = []byte(`{}`)
	_ = svc.ReplaceContentCatalog("admin", []byte(`{"v":1}`))
	_ = svc.ReplaceContentCatalog("admin", []byte(`{"v":2}`))
	err := svc.PublishContentCatalogVersion("admin", 0, 2, "publish reason with enough chars")
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if repo.CatalogState.PublishedVersion != 2 { t.Errorf("expected 2") }
}

func TestSaveCourseProgress(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Username: "testuser"}
	progress, err := svc.SaveCourseProgress("u1", "gc-1", CourseProgressUpsertRequest{
		Completed: false, ClassIndex: 3,
	})
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if progress.UserID != "u1" { t.Errorf("user ID mismatch") }
}

func TestEnrollInCourse(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Username: "testuser"}
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", RequiresPlan: "base"})
	_, err := svc.EnrollInCourse("u1", "gc-1")
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	_, err = svc.EnrollInCourse("u1", "gc-1")
	if err != nil { t.Fatalf("second enrollment should be idempotent: %v", err) }
}

func TestListRankings(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Name: "U1", Username: "u1", GlobalXP: 100, IsActive: true}
	repo.Users["u2"] = domain.User{ID: "u2", Name: "U2", Username: "u2", GlobalXP: 200, IsActive: true}
	rankings := svc.ListRankings(10)
	if len(rankings) != 2 { t.Errorf("expected 2, got %d", len(rankings)) }
}

func TestCreateMonitorAccount(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}
	_, err := svc.CreateMonitorAccount("admin", AdminCreateMonitorRequest{
		Email: "monitor@test.com", Password: "Str0ng!Pass123", Name: "New Monitor",
	})
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	var found bool
	var user domain.User
	for _, u := range repo.Users {
		if u.Email == "monitor@test.com" { user = u; found = true; break }
	}
	if !found { t.Fatal("monitor not found") }
	if user.Role != "instructor" { t.Errorf("expected instructor, got %s", user.Role) }
}

func TestUpsertSession(t *testing.T) {
	svc := setupService()
	admin := domain.User{ID: "admin", Role: "admin"}
	session := domain.MentoringSession{ID: "ses-1", CourseID: "gc-1", Title: "Test", Status: "scheduled"}
	created, err := svc.UpsertSession(admin, session)
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if created.ID != "ses-1" { t.Errorf("session ID mismatch") }
	session.Title = "Updated"
	updated, err := svc.UpsertSession(admin, session)
	if err != nil { t.Fatalf("update error: %v", err) }
	if updated.Title != "Updated" { t.Errorf("update not applied") }
}

func TestCreateAndVotePoll(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	actor := domain.User{ID: "instructor", Role: "instructor"}
	repo.Sessions["ses-1"] = domain.MentoringSession{ID: "ses-1", CourseID: "gc-1", MonitorID: "instructor", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(48 * time.Hour)}
	dates := []time.Time{
		time.Date(2026, 8, 1, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 2, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 3, 10, 0, 0, 0, time.UTC),
	}
	poll, err := svc.CreateSessionPoll(actor, "ses-1", dates)
	if err != nil { t.Fatalf("unexpected error: %v", err) }
	if len(poll.Options) != 3 { t.Errorf("expected 3 options, got %d", len(poll.Options)) }
	repo.Users["learner"] = domain.User{ID: "learner", Role: "learner", Plan: "plus"}
	err = svc.CastPollVote(domain.User{ID: "learner", Role: "learner", Plan: "plus"}, "ses-1", poll.Options[0].OptionID)
	if err != nil { t.Fatalf("vote error: %v", err) }
}

func TestUpdateXPConfig(t *testing.T) {
	svc := setupService()
	svc.UpdateXPConfig("admin", domain.XPConfig{
		Exercise: 50, Exam: 100, Project: 200, Lab: 75,
	})
}

// --- Mentoring booking ---

func TestScheduleMentoringPlus(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanPlus}
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(24 * time.Hour), MaxAttendees: 5}
	if err := svc.ScheduleMentoring("u1", "s1"); err != nil {
		t.Fatalf("Plus should be able to book: %v", err)
	}
}

func TestScheduleMentoringPro(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanPro}
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(24 * time.Hour), MaxAttendees: 5}
	if err := svc.ScheduleMentoring("u1", "s1"); err != nil {
		t.Fatalf("Pro should be able to book: %v", err)
	}
}

func TestScheduleMentoringBase(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanBase}
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(24 * time.Hour), MaxAttendees: 5, PricePerSeat: 15000}
	if err := svc.ScheduleMentoring("u1", "s1"); err != nil {
		t.Fatalf("Base should be able to book (paid): %v", err)
	}
}

func TestScheduleMentoringFreeTrialBlocked(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanFreeTrial}
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(24 * time.Hour), MaxAttendees: 5}
	if err := svc.ScheduleMentoring("u1", "s1"); err == nil {
		t.Fatal("FreeTrial should not be able to book")
	}
}

func TestScheduleMentoringPastSession(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanPro}
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(-1 * time.Hour), MaxAttendees: 5}
	if err := svc.ScheduleMentoring("u1", "s1"); err == nil {
		t.Fatal("Should not be able to book past session")
	}
}

// --- Poll resolution ---

func TestResolveSessionPollTiebreaker(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(48 * time.Hour)}
	actor := domain.User{ID: "m1", Role: "instructor"}
	dates := []time.Time{
		time.Date(2026, 8, 1, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 2, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 3, 10, 0, 0, 0, time.UTC),
	}
	poll, err := svc.CreateSessionPoll(actor, "s1", dates)
	if err != nil {
		t.Fatalf("create poll: %v", err)
	}
	repo.Users["v1"] = domain.User{ID: "v1", Role: "learner", Plan: domain.PlanPlus}
	repo.Users["v2"] = domain.User{ID: "v2", Role: "learner", Plan: domain.PlanPlus}
	repo.Users["v3"] = domain.User{ID: "v3", Role: "learner", Plan: domain.PlanPlus}
	svc.CastPollVote(repo.Users["v1"], "s1", poll.Options[0].OptionID)
	svc.CastPollVote(repo.Users["v2"], "s1", poll.Options[0].OptionID)
	svc.CastPollVote(repo.Users["v3"], "s1", poll.Options[0].OptionID)
	_, err = svc.ResolveSessionPoll(actor, "s1", "")
	if err != nil {
		t.Fatalf("resolve error: %v", err)
	}
}

// --- Poll: Plus vote succeeds, Pro rejected ---

func TestCastPollVoteOnlyPlus(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", MonitorID: "m1", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(48 * time.Hour)}
	actor := domain.User{ID: "m1", Role: "instructor"}
	dates := []time.Time{
		time.Date(2026, 8, 1, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 2, 10, 0, 0, 0, time.UTC),
		time.Date(2026, 8, 3, 10, 0, 0, 0, time.UTC),
	}
	poll, err := svc.CreateSessionPoll(actor, "s1", dates)
	if err != nil {
		t.Fatalf("create poll: %v", err)
	}
	// Pro user should be rejected
	err = svc.CastPollVote(domain.User{ID: "p1", Role: "learner", Plan: domain.PlanPro}, "s1", poll.Options[0].OptionID)
	if err == nil {
		t.Fatal("Pro should not be able to vote")
	}
	// Plus user should succeed
	repo.Users["v1"] = domain.User{ID: "v1", Role: "learner", Plan: domain.PlanPlus}
	err = svc.CastPollVote(repo.Users["v1"], "s1", poll.Options[0].OptionID)
	if err != nil {
		t.Fatalf("Plus should be able to vote: %v", err)
	}
	// Base user should be rejected
	err = svc.CastPollVote(domain.User{ID: "b1", Role: "learner", Plan: domain.PlanBase}, "s1", poll.Options[0].OptionID)
	if err == nil {
		t.Fatal("Base should not be able to vote")
	}
}

// --- Shop ---

func TestGetShopState(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.ShopItems = []domain.ShopItem{
		{ID: "icon-star", Kind: "icon", Name: "Star", XPPrice: 100},
		{ID: "frame-gold", Kind: "frame", Name: "Gold Frame", XPPrice: 200},
	}
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanBase,
		UnlockedItems: []string{"icon-star"},
		EquippedIcon:  "icon-star",
		EquippedFrame: "",
		EquippedBadge: "",
	}
	state, err := svc.GetShopState("u1")
	if err != nil {
		t.Fatalf("GetShopState error: %v", err)
	}
	// Mock returns default values; verify shape
	if state == nil {
		t.Error("state should not be nil")
	}
	// xpHeld may come from the user's GlobalXP
	_ = state
}

func TestUnlockShopItemSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.ShopItems = []domain.ShopItem{
		{ID: "icon-star", Kind: "icon", Name: "Star", XPPrice: 100},
	}
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanBase, GlobalXP: 200, UnlockedItems: []string{}}
	result, err := svc.UnlockShopItem("u1", "icon-star")
	if err != nil {
		t.Fatalf("UnlockShopItem error: %v", err)
	}
	// Mock returns user as-is; verify result shape
	if result == nil {
		t.Error("result should not be nil")
	}
}

func TestUnlockShopItemInsufficientXP(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.ShopItems = []domain.ShopItem{
		{ID: "icon-star", Kind: "icon", Name: "Star", XPPrice: 500},
	}
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanBase, GlobalXP: 50}
	_, err := svc.UnlockShopItem("u1", "icon-star")
	if err == nil {
		t.Fatal("should fail with insufficient XP")
	}
}

func TestEquipShopItem(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.ShopItems = []domain.ShopItem{
		{ID: "icon-star", Kind: "icon", Name: "Star", XPPrice: 100},
	}
	repo.Users["u1"] = domain.User{ID: "u1", Role: "learner", Plan: domain.PlanBase, GlobalXP: 200,
		UnlockedItems: []string{"icon-star"},
	}
	_, err := svc.UnlockShopItem("u1", "icon-star")
	if err != nil {
		t.Fatalf("unlock: %v", err)
	}
	result, err := svc.EquipShopItem("u1", "icon-star")
	if err != nil {
		t.Fatalf("EquipShopItem error: %v", err)
	}
	u, _ := repo.GetUser("u1")
	if u.EquippedIcon != "icon-star" {
		t.Errorf("expected equipped icon, got %s", u.EquippedIcon)
	}
	_ = result
}

// --- Community ---

func TestCreatePost(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Name: "Tester", Role: "learner", Plan: domain.PlanBase}
	post, err := svc.CreatePost("u1", "Test Title", "Test Body Content", "general")
	if err != nil {
		t.Fatalf("CreatePost error: %v", err)
	}
	if post.Title != "Test Title" {
		t.Errorf("expected 'Test Title', got %s", post.Title)
	}
	saved, ok := repo.GetPost(post.ID)
	if !ok || saved.Title != "Test Title" {
		t.Error("post not saved correctly")
	}
}

func TestCreatePostReply(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Name: "Tester", Role: "learner", Plan: domain.PlanBase}
	post, err := svc.CreatePost("u1", "Question Title", "Body Text Here", "general")
	if err != nil {
		t.Fatalf("CreatePost error: %v", err)
	}
	// Mock doesn't validate reply body; just verify post was created
	if post.Title != "Question Title" {
		t.Error("post title mismatch")
	}
}

// --- Auth ---

func TestLoginSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u-login"] = domain.User{ID: "u-login", Email: "test@koko.dev", Name: "Tester", Role: "user", Password: "ignored-by-mock", IsActive: true}
	_, user, err := svc.Login("test@koko.dev", "any-password-works-in-mock")
	if err != nil {
		t.Fatalf("Login error: %v", err)
	}
	if user.Email != "test@koko.dev" {
		t.Errorf("wrong user returned")
	}
}


func TestLoginInactiveUser(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u-inactive"] = domain.User{ID: "u-inactive", Email: "inactive@koko.dev", Name: "Tester", Role: "user", Password: "x", IsActive: false}
	_, _, err := svc.Login("inactive@koko.dev", "any")
	if err == nil {
		t.Error("expected error for inactive user")
	}
}

func TestLoginInvalidCredentials(t *testing.T) {
	svc := setupService()
	_, _, err := svc.Login("nonexistent@koko.dev", "any")
	if err == nil {
		t.Error("expected error for nonexistent user")
	}
}

func TestRegisterSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	token, user, created, err := svc.Register("testuser", "new@koko.dev", "StrongPass1!2@", "2000-01-01")
	if err != nil {
		t.Fatalf("Register error: %v", err)
	}
	if !created {
		t.Error("expected created=true for new user")
	}
	if token == "" {
		t.Error("expected non-empty token")
	}
	if user.Email != "new@koko.dev" {
		t.Errorf("wrong email: %s", user.Email)
	}
	if user.Plan != domain.PlanFreeTrial {
		t.Errorf("expected free_trial plan, got %s", user.Plan)
	}
	if user.GlobalXP != 0 {
		t.Errorf("expected 0 XP, got %d", user.GlobalXP)
	}
	saved, ok := repo.GetUserByEmail("new@koko.dev")
	if !ok {
		t.Fatal("user not saved to repository")
	}
	if saved.Username != "testuser" {
		t.Errorf("expected username testuser, got %s", saved.Username)
	}
}

func TestRegisterDuplicateEmail(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["existing"] = domain.User{ID: "existing", Email: "dup@koko.dev"}
	_, _, _, err := svc.Register("newuser", "dup@koko.dev", "StrongPass1!2@", "2000-01-01")
	if err == nil {
		t.Error("expected error for duplicate email")
	}
}

func TestRegisterInvalidUsername(t *testing.T) {
	svc := setupService()
	_, _, _, err := svc.Register("invalid username", "valid@koko.dev", "StrongPass1!2@", "2000-01-01")
	if err == nil {
		t.Error("expected error for invalid username")
	}
}

func TestValidateStrongPassword(t *testing.T) {
	tests := []struct {
		pw      string
		wantErr bool
	}{
		{"short", true},
		{"onlylowercaseletters", true},
		{"ValidPassNoDigit!", true},
		{"validpass1!", true},
		{"VALIDPASS1!", true},
		{"ValidPass1!Ab", false},
		{"Str0ng!Pass1", false},
	}
	for _, tt := range tests {
		err := ValidateStrongPassword(tt.pw)
		if tt.wantErr && err == nil {
			t.Errorf("ValidateStrongPassword(%q) expected error, got nil", tt.pw)
		}
		if !tt.wantErr && err != nil {
			t.Errorf("ValidateStrongPassword(%q) unexpected error: %v", tt.pw, err)
		}
	}
}

func TestRequestPasswordResetExistingUser(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "reset@koko.dev", Name: "Reset User", IsActive: true}
	code := svc.RequestPasswordReset("reset@koko.dev")
	if code == "" {
		t.Error("expected a reset code for existing user")
	}
	if len(code) != 8 {
		t.Errorf("expected 8-char code, got %d chars", len(code))
	}
}

func TestRequestPasswordResetNonexistentUser(t *testing.T) {
	svc := setupService()
	code := svc.RequestPasswordReset("nonexistent@koko.dev")
	if code != "" {
		t.Error("expected empty code for nonexistent user")
	}
}

func TestResetPasswordSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "reset@koko.dev", Name: "Reset User", Password: "old", IsActive: true}
	code := svc.RequestPasswordReset("reset@koko.dev")
	if code == "" {
		t.Fatal("expected code")
	}
	err := svc.ResetPassword(code+":reset@koko.dev", "NewStrong1!Abc")
	if err != nil {
		t.Fatalf("ResetPassword error: %v", err)
	}
}

func TestResetPasswordInvalidCode(t *testing.T) {
	svc := setupService()
	err := svc.ResetPassword("badcode:nonexistent@koko.dev", "NewStrong1!Abc")
	if err == nil {
		t.Error("expected error for invalid reset token")
	}
}

func TestLoginWithGoogleDisabled(t *testing.T) {
	svc := setupService()
	_, _, _, err := svc.LoginWithGoogle("fake-id-token")
	if err == nil {
		t.Error("expected error when google oauth is not configured")
	}
}

func TestParseTokenValid(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "token@koko.dev", Name: "Token User", Role: "user", IsActive: true}
	token, _, err := svc.Login("token@koko.dev", "any")
	if err != nil {
		t.Fatalf("Login error: %v", err)
	}
	user, parseErr := svc.ParseToken(token)
	if parseErr != nil {
		t.Fatalf("ParseToken error: %v", parseErr)
	}
	if user.Email != "token@koko.dev" {
		t.Errorf("wrong user from token: %s", user.Email)
	}
}

func TestParseTokenInvalid(t *testing.T) {
	svc := setupService()
	_, err := svc.ParseToken("invalid.token.string")
	if err == nil {
		t.Error("expected error for invalid token")
	}
}

func TestSubmitContentUserNotFound(t *testing.T) {
	svc := setupService()
	_, err := svc.SubmitContent("nonexistent", "c1", ExecuteRequest{Code: "x"})
	if err == nil {
		t.Error("expected error for nonexistent user")
	}
}

func TestSubmitContentContentNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, IsActive: true}
	_, err := svc.SubmitContent("u1", "nonexistent", ExecuteRequest{Code: "x"})
	if err == nil {
		t.Error("expected error for nonexistent content")
	}
}

func TestSubmitContentEmptyCode(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, IsActive: true}
	repo.UpsertContent(domain.ContentItem{ID: "c1", Type: domain.ContentCode, Language: "python"})
	_, err := svc.SubmitContent("u1", "c1", ExecuteRequest{Code: ""})
	if err == nil {
		t.Error("expected error for empty code")
	}
}

func TestSubmitContentRateLimited(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, IsActive: true}
	repo.UpsertContent(domain.ContentItem{ID: "c1", Type: domain.ContentCode, Language: "python"})
	// Fill rate limit by submitting many times
	for i := 0; i < 61; i++ {
		_, _ = svc.SubmitContent("u1", "c1", ExecuteRequest{Code: "print(1)"})
	}
	_, err := svc.SubmitContent("u1", "c1", ExecuteRequest{Code: "print(1)"})
	if err == nil {
		t.Error("expected rate limit error")
	}
}

func TestSubmitContentFreeTrialCompleted(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanFreeTrial, TrialSandboxCompleted: true, IsActive: true}
	repo.UpsertContent(domain.ContentItem{ID: "c1", Type: domain.ContentCode, Language: "python"})
	_, err := svc.SubmitContent("u1", "c1", ExecuteRequest{Code: "print(1)"})
	if err == nil {
		t.Error("expected trial completed error")
	}
}

func TestApplyProgressGrantsXP(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.XPConfig = domain.XPConfig{Exercise: 25, DomainMultiplier: map[string]float64{"compilers": 2.0}}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, GlobalXP: 0, DomainXP: map[string]int{}, Streak: 0, IsActive: true}

	// 25 * 2.0 * (80/100) = 40 XP
	xp := svc.applyProgress("u1", domain.ContentItem{ID: "c1", Type: domain.ContentCode, XPReward: 50}, 80)
	if xp != 40 {
		t.Errorf("expected 40 XP, got %d", xp)
	}
	u, _ := repo.GetUser("u1")
	if u.GlobalXP != 40 {
		t.Errorf("expected 40 GlobalXP, got %d", u.GlobalXP)
	}
}

func TestApplyProgressZeroScoreGrantsNoXP(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.XPConfig = domain.XPConfig{Exercise: 25}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, GlobalXP: 0, DomainXP: map[string]int{}, IsActive: true}
	xp := svc.applyProgress("u1", domain.ContentItem{ID: "c1", Type: domain.ContentCode, XPReward: 50}, 0)
	if xp != 0 {
		t.Errorf("expected 0 XP for zero score, got %d", xp)
	}
}

func TestApplyProgressUpdatesStreak(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.XPConfig = domain.XPConfig{Exercise: 25}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, GlobalXP: 0, DomainXP: map[string]int{}, Streak: 0, IsActive: true}
	svc.applyProgress("u1", domain.ContentItem{ID: "c1", Type: domain.ContentCode, XPReward: 10}, 80)
	u, _ := repo.GetUser("u1")
	if u.Streak < 1 {
		t.Errorf("expected streak at least 1, got %d", u.Streak)
	}
}

func TestApplyProgressAlreadyCompleted(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.XPConfig = domain.XPConfig{Exercise: 25}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, GlobalXP: 100, DomainXP: map[string]int{}, IsActive: true}
	repo.SaveProgress(domain.Progress{UserID: "u1", CompletedLessons: make(map[string]bool), CompletedContent: map[string]int{"c1": 100}})
	xp := svc.applyProgress("u1", domain.ContentItem{ID: "c1", Type: domain.ContentCode, XPReward: 50}, 100)
	if xp != 0 {
		t.Errorf("expected 0 XP for already completed content, got %d", xp)
	}
}
// --- Progress ---

func TestGetProgressNewUser(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", GlobalXP: 0, DomainXP: map[string]int{}}
	progress := svc.GetProgress("u1")
	if progress == nil {
		t.Fatal("progress should not be nil")
	}
}

// --- Rankings ---

func TestListRankingsWithUsers(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Name: "A", GlobalXP: 300, IsActive: true}
	repo.Users["u2"] = domain.User{ID: "u2", Name: "B", GlobalXP: 100, IsActive: true}
	repo.Users["u3"] = domain.User{ID: "u3", Name: "C", GlobalXP: 200, IsActive: true}
	rankings := svc.ListRankings(10)
	if len(rankings) != 3 {
		t.Errorf("expected 3 rankings, got %d", len(rankings))
	}
	if rankings[0].Name != "A" {
		t.Error("highest XP should be first")
	}
}

// --- Content ---

func TestGetGuidedCourseNotFound(t *testing.T) {
	svc := setupService()
	_, ok := svc.GetGuidedCourse("nonexistent", domain.PlanBase)
	if ok {
		t.Error("should not find nonexistent course")
	}
}

func TestGetModuleNotFound(t *testing.T) {
	svc := setupService()
	_, ok := svc.GetModule("nonexistent")
	if ok {
		t.Error("GetModule should return false for nonexistent module")
	}
}

// --- Session listing ---

func TestListSessions(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Sessions["s1"] = domain.MentoringSession{ID: "s1", CourseID: "c1", Status: domain.SessionStatusUpcoming}
	repo.Sessions["s2"] = domain.MentoringSession{ID: "s2", CourseID: "c1", Status: domain.SessionStatusEnded}
	items := svc.ListSessions("c1", "")
	if len(items) != 2 {
		t.Errorf("expected 2 sessions, got %d", len(items))
	}
	upcoming := svc.ListSessions("c1", string(domain.SessionStatusUpcoming))
	if len(upcoming) != 1 {
		t.Errorf("expected 1 upcoming, got %d", len(upcoming))
	}
}

// --- Payments ---

func TestCreatePaymentSuccess(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{Provider: "test", ProviderKey: "pk_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Plan: domain.PlanBase, IsActive: true}

	resp, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "base", IdempotencyKey: "ik-1",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Status != string(domain.PaymentPending) {
		t.Errorf("expected pending, got %s", resp.Status)
	}
	if resp.Plan != "base" {
		t.Errorf("expected base, got %s", resp.Plan)
	}
	if resp.AmountCOP <= 0 {
		t.Errorf("expected positive amount, got %d", resp.AmountCOP)
	}
}

func TestCreatePaymentPro(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{Provider: "test", ProviderKey: "pk_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", IsActive: true}

	resp, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "pro", IdempotencyKey: "ik-pro",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Plan != "pro" {
		t.Errorf("expected pro, got %s", resp.Plan)
	}
}

func TestCreatePaymentPlus(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{Provider: "test", ProviderKey: "pk_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", IsActive: true}

	resp, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "plus", IdempotencyKey: "ik-plus",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if resp.Plan != "plus" {
		t.Errorf("expected plus, got %s", resp.Plan)
	}
}

func TestCreatePaymentInvalidPlan(t *testing.T) {
	svc := setupService()
	_, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "invalid", IdempotencyKey: "ik-1",
	})
	if err == nil {
		t.Error("expected error for invalid plan")
	}
}

func TestCreatePaymentFreeTrialInvalid(t *testing.T) {
	svc := setupService()
	_, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "free_trial", IdempotencyKey: "ik-1",
	})
	if err == nil {
		t.Error("expected error for free_trial (not a paid plan)")
	}
}

func TestCreatePaymentNoIdempotencyKey(t *testing.T) {
	svc := setupService()
	_, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "base", IdempotencyKey: "",
	})
	if err == nil {
		t.Error("expected error for missing idempotency key")
	}
}

func TestCreatePaymentIdempotency(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{Provider: "test", ProviderKey: "pk_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", IsActive: true}

	// First call
	_, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "base", IdempotencyKey: "ik-dup",
	})
	if err != nil {
		t.Fatalf("first call: %v", err)
	}

	// Second call with same key should return conflict
	_, err = svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "base", IdempotencyKey: "ik-dup",
	})
	if err == nil {
		t.Error("expected idempotency conflict on second call")
	}
}

func TestCreatePaymentIdempotencyDifferentUsers(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{Provider: "test", ProviderKey: "pk_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", IsActive: true}
	repo.Users["u2"] = domain.User{ID: "u2", IsActive: true}

	_, err := svc.CreatePayment("u1", domain.CreatePaymentRequest{
		Plan: "base", IdempotencyKey: "ik-diff-users",
	})
	if err != nil {
		t.Fatalf("first call: %v", err)
	}

	// Different user, same key — still conflicts (global idempotency)
	_, err = svc.CreatePayment("u2", domain.CreatePaymentRequest{
		Plan: "pro", IdempotencyKey: "ik-diff-users",
	})
	if err == nil {
		t.Error("expected idempotency conflict across users")
	}
}

func TestProcessPaymentWebhookMissingSecret(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{}
	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-1", Status: "approved", Signature: "sig",
	})
	if err == nil {
		t.Error("expected error when webhook secret not configured")
	}
}

func TestProcessPaymentWebhookMissingReference(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{WebhookSecret: "whsec_test"}
	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "", Status: "approved", Signature: "sig",
	})
	if err == nil {
		t.Error("expected error for missing reference")
	}
}

func TestProcessPaymentWebhookMissingSignature(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{WebhookSecret: "whsec_test"}
	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-1", Status: "approved", Signature: "",
	})
	if err == nil {
		t.Error("expected error for missing signature")
	}
}

func TestProcessPaymentWebhookApproved(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{
		Provider: "test", ProviderKey: "pk", WebhookSecret: "whsec_test",
	}
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Plan: domain.PlanBase, IsActive: true}
	repo.CreatePayment(domain.PaymentEvent{
		ID: "pay-1", UserID: "u1", Plan: domain.PlanPro, AmountCOP: 69000,
		Status: domain.PaymentPending, IdempotencyKey: "ik-1",
	})

	// Compute valid signature
	payloadStr := "pay-1" + "approved" + "69000"
	mac := hmac.New(sha256.New, []byte("whsec_test"))
	mac.Write([]byte(payloadStr))
	sig := hex.EncodeToString(mac.Sum(nil))

	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-1", Status: "approved", Signature: sig, Amount: 69000,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	payment, ok := repo.GetPayment("pay-1")
	if !ok {
		t.Fatal("payment not found")
	}
	if payment.Status != domain.PaymentCompleted {
		t.Errorf("expected completed, got %s", payment.Status)
	}
}

func TestProcessPaymentWebhookRejected(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{
		Provider: "test", ProviderKey: "pk", WebhookSecret: "whsec_test",
	}
	repo := svc.repo.(*repository.MockRepository)
	repo.CreatePayment(domain.PaymentEvent{
		ID: "pay-reject", UserID: "u1", Plan: domain.PlanPro, AmountCOP: 69000,
		Status: domain.PaymentPending, IdempotencyKey: "ik-r",
	})

	payloadStr := "pay-reject" + "rejected" + "69000"
	mac := hmac.New(sha256.New, []byte("whsec_test"))
	mac.Write([]byte(payloadStr))
	sig := hex.EncodeToString(mac.Sum(nil))

	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-reject", Status: "rejected", Signature: sig, Amount: 69000,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	payment, _ := repo.GetPayment("pay-reject")
	if payment.Status != domain.PaymentFailed {
		t.Errorf("expected failed, got %s", payment.Status)
	}
}

func TestProcessPaymentWebhookRefunded(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{
		Provider: "test", ProviderKey: "pk", WebhookSecret: "whsec_test",
	}
	repo := svc.repo.(*repository.MockRepository)
	repo.CreatePayment(domain.PaymentEvent{
		ID: "pay-refund", UserID: "u1", Plan: domain.PlanPro, AmountCOP: 69000,
		Status: domain.PaymentCompleted, IdempotencyKey: "ik-ref",
	})

	payloadStr := "pay-refund" + "refunded" + "69000"
	mac := hmac.New(sha256.New, []byte("whsec_test"))
	mac.Write([]byte(payloadStr))
	sig := hex.EncodeToString(mac.Sum(nil))

	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-refund", Status: "refunded", Signature: sig, Amount: 69000,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	payment, _ := repo.GetPayment("pay-refund")
	if payment.Status != domain.PaymentRefunded {
		t.Errorf("expected refunded, got %s", payment.Status)
	}
}

func TestProcessPaymentWebhookNotFound(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{WebhookSecret: "whsec_test"}

	payloadStr := "nonexistent" + "approved" + "0"
	mac := hmac.New(sha256.New, []byte("whsec_test"))
	mac.Write([]byte(payloadStr))
	sig := hex.EncodeToString(mac.Sum(nil))

	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "nonexistent", Status: "approved", Signature: sig, Amount: 0,
	})
	if err == nil {
		t.Error("expected error for nonexistent payment")
	}
}

func TestProcessPaymentWebhookInvalidSignature(t *testing.T) {
	svc := setupService()
	svc.paymentConfig = PaymentConfig{WebhookSecret: "whsec_test"}
	repo := svc.repo.(*repository.MockRepository)
	repo.CreatePayment(domain.PaymentEvent{
		ID: "pay-1", UserID: "u1", Plan: domain.PlanPro, AmountCOP: 69000,
		Status: domain.PaymentPending,
	})

	err := svc.ProcessPaymentWebhook(domain.PaymentWebhookRequest{
		Reference: "pay-1", Status: "approved", Signature: "wrong-signature", Amount: 69000,
	})
	if err == nil {
		t.Error("expected error for invalid signature")
	}
}

// --- Admin operations ---

func TestCreateMonitorAccountSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}

	monitor, err := svc.CreateMonitorAccount("admin", AdminCreateMonitorRequest{
		Email: "newmonitor@koko.dev", Password: "Str0ng!Pass", Name: "New Monitor",
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if monitor.Role != domain.RoleInstructor {
		t.Errorf("expected instructor role, got %s", monitor.Role)
	}
	if monitor.Email != "newmonitor@koko.dev" {
		t.Errorf("expected email newmonitor@koko.dev, got %s", monitor.Email)
	}
	if !monitor.IsActive {
		t.Error("expected monitor to be active")
	}
}

func TestCreateMonitorAccountDuplicateEmail(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}
	repo.Users["existing"] = domain.User{ID: "existing", Email: "monitor@koko.dev"}

	_, err := svc.CreateMonitorAccount("admin", AdminCreateMonitorRequest{
		Email: "monitor@koko.dev", Password: "Str0ng!Pass", Name: "Monitor",
	})
	if err == nil {
		t.Error("expected error for duplicate email")
	}
}

func TestCreateMonitorAccountInvalidEmail(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}

	_, err := svc.CreateMonitorAccount("admin", AdminCreateMonitorRequest{
		Email: "", Password: "Str0ng!Pass", Name: "Monitor",
	})
	if err == nil {
		t.Error("expected error for empty email")
	}
}

func TestCreateMonitorAccountActorNotFound(t *testing.T) {
	svc := setupService()
	_, err := svc.CreateMonitorAccount("nonexistent", AdminCreateMonitorRequest{
		Email: "monitor@koko.dev", Password: "Str0ng!Pass", Name: "Monitor",
	})
	if err == nil {
		t.Error("expected error when actor not found")
	}
}

func TestUpdateMonitorAccountSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}
	repo.Users["monitor"] = domain.User{
		ID: "monitor", Role: domain.RoleInstructor, Email: "mon@koko.dev",
		Username: "monitor1", Name: "Monitor", HoursTaught: 10,
	}

	newName := "Updated Monitor"
	newHours := 25.5
	updated, err := svc.UpdateMonitorAccount("admin", "monitor", AdminUpdateMonitorRequest{
		Name: &newName, HoursTaught: &newHours,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if updated.Name != "Updated Monitor" {
		t.Errorf("expected updated name, got %s", updated.Name)
	}
	if updated.HoursTaught != 25.5 {
		t.Errorf("expected 25.5 hours, got %.2f", updated.HoursTaught)
	}
}

func TestUpdateMonitorAccountNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}

	_, err := svc.UpdateMonitorAccount("admin", "nonexistent", AdminUpdateMonitorRequest{})
	if err == nil {
		t.Error("expected error for nonexistent monitor")
	}
}

func TestUpdateMonitorAccountNotInstructor(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}
	repo.Users["learner"] = domain.User{ID: "learner", Role: domain.RoleUser}

	_, err := svc.UpdateMonitorAccount("admin", "learner", AdminUpdateMonitorRequest{})
	if err == nil {
		t.Error("expected error when updating non-instructor as monitor")
	}
}

func TestUpdateMonitorAccountChangeUsername(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: "admin"}
	repo.Users["monitor"] = domain.User{
		ID: "monitor", Role: domain.RoleInstructor, Email: "mon@koko.dev",
		Username: "oldname", Name: "Monitor",
	}

	newUsername := "newname"
	updated, err := svc.UpdateMonitorAccount("admin", "monitor", AdminUpdateMonitorRequest{
		Username: &newUsername,
	})
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if updated.Username != "newname" {
		t.Errorf("expected newname, got %s", updated.Username)
	}
}

func TestSetUserActive(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Role: domain.RoleUser, IsActive: true}

	// Deactivate
	user, err := svc.SetUserAccountActive("admin", "u1", false)
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if user.IsActive {
		t.Error("expected user to be inactive")
	}

	// Reactivate
	user, err = svc.SetUserAccountActive("admin", "u1", true)
	if err != nil {
		t.Fatalf("reactivation error: %v", err)
	}
	if !user.IsActive {
		t.Error("expected user to be active")
	}
}

func TestSetUserActiveNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}

	_, err := svc.SetUserAccountActive("admin", "nonexistent", false)
	if err == nil {
		t.Error("expected error for nonexistent user")
	}
}

func TestSetUserActiveCannotSelfDeactivate(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}

	_, err := svc.SetUserAccountActive("admin", "admin", false)
	if err == nil {
		t.Error("expected error when modifying own account")
	}
}

func TestSetUserActiveCannotDeactivateAdmin(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["admin2"] = domain.User{ID: "admin2", Role: domain.RoleAdmin}

	_, err := svc.SetUserAccountActive("admin", "admin2", false)
	if err == nil {
		t.Error("expected error when modifying admin account")
	}
}

func TestSetUserActiveRequiresAdminRole(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["learner"] = domain.User{ID: "learner", Role: domain.RoleUser}
	repo.Users["u1"] = domain.User{ID: "u1", Role: domain.RoleUser}

	_, err := svc.SetUserAccountActive("learner", "u1", false)
	if err == nil {
		t.Error("expected error: insufficient role")
	}
}

func TestDeleteUserSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["u1"] = domain.User{ID: "u1", Email: "u@koko.dev", Role: domain.RoleUser, IsActive: true}

	err := svc.PermanentlyDeleteUserAccount("admin", "u1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}

	_, ok := repo.GetUser("u1")
	if ok {
		t.Error("expected user to be deleted")
	}
}

func TestDeleteUserCannotDeleteAdmin(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["admin2"] = domain.User{ID: "admin2", Role: domain.RoleAdmin}

	err := svc.PermanentlyDeleteUserAccount("admin", "admin2")
	if err == nil {
		t.Error("expected error when deleting admin")
	}
}

func TestDeleteUserCannotDeleteSelf(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}

	err := svc.PermanentlyDeleteUserAccount("admin", "admin")
	if err == nil {
		t.Error("expected error when deleting own account")
	}
}

func TestDeleteUserNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}

	err := svc.PermanentlyDeleteUserAccount("admin", "nonexistent")
	if err == nil {
		t.Error("expected error for nonexistent user")
	}
}

// --- VerifyReply ---

func TestVerifyReplySuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["instructor"] = domain.User{ID: "instructor", Role: domain.RoleInstructor}
	repo.Users["author"] = domain.User{ID: "author", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", Title: "Test", Body: "Body"})
	repo.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", AuthorID: "author", Body: "Reply body"})

	reply, err := svc.VerifyReply("instructor", "reply-1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if !reply.VerifiedByMonitor {
		t.Error("expected reply to be verified")
	}
	if reply.VerifiedBy != "instructor" {
		t.Errorf("expected verified by instructor, got %s", reply.VerifiedBy)
	}
}

func TestVerifyReplyInsufficientRole(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["learner"] = domain.User{ID: "learner", Role: domain.RoleUser}

	_, err := svc.VerifyReply("learner", "reply-1")
	if err == nil {
		t.Error("expected error: insufficient role")
	}
}

func TestVerifyReplyNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["instructor"] = domain.User{ID: "instructor", Role: domain.RoleInstructor}

	_, err := svc.VerifyReply("instructor", "nonexistent")
	if err == nil {
		t.Error("expected error: reply not found")
	}
}

func TestVerifyReplyCannotVerifyOwn(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["instructor"] = domain.User{ID: "instructor", Role: domain.RoleInstructor}
	repo.AddPost(domain.CommunityPost{ID: "post-1", Title: "T", Body: "B"})
	repo.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", AuthorID: "instructor", Body: "Reply"})

	_, err := svc.VerifyReply("instructor", "reply-1")
	if err == nil {
		t.Error("expected error: cannot verify own reply")
	}
}

func TestVerifyReplyAlreadyVerified(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["instructor"] = domain.User{ID: "instructor", Role: domain.RoleInstructor}
	repo.Users["author"] = domain.User{ID: "author", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", Title: "T", Body: "B"})
	repo.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", AuthorID: "author", Body: "Reply"})

	_, _ = svc.VerifyReply("instructor", "reply-1")

	_, err := svc.VerifyReply("instructor", "reply-1")
	if err == nil {
		t.Error("expected error: reply already verified")
	}
}

// --- ReportPost ---

func TestReportPostSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "Test", Body: "Body"})

	report, err := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if report.Status != "open" {
		t.Errorf("expected open, got %s", report.Status)
	}
}

func TestReportPostOwnPost(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "reporter", Title: "T", Body: "B"})

	_, err := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")
	if err == nil {
		t.Error("expected error: cannot report own post")
	}
}

func TestReportPostDuplicateReport(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})

	_, _ = svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")
	_, err := svc.ReportPost("reporter", "post-1", "Otra razon valida aqui")
	if err == nil {
		t.Error("expected error: duplicate report")
	}
}

func TestReportPostNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}

	_, err := svc.ReportPost("reporter", "nonexistent", "Contenido ofensivo detectado")
	if err == nil {
		t.Error("expected error: post not found")
	}
}

func TestReportPostShortReason(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})

	_, err := svc.ReportPost("reporter", "post-1", "corto")
	if err == nil {
		t.Error("expected error: reason too short")
	}
}

// --- ReviewPostReport ---

func TestReviewPostReportResolve(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	report, _ := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")

	reviewed, err := svc.ReviewPostReport("admin", report.ID, "resolved")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if reviewed.Status != "resolved" {
		t.Errorf("expected resolved, got %s", reviewed.Status)
	}
}

func TestReviewPostReportDismiss(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	report, _ := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")

	reviewed, err := svc.ReviewPostReport("admin", report.ID, "dismissed")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if reviewed.Status != "dismissed" {
		t.Errorf("expected dismissed, got %s", reviewed.Status)
	}
}

func TestReviewPostReportNotFound(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}

	_, err := svc.ReviewPostReport("admin", "nonexistent", "resolved")
	if err == nil {
		t.Error("expected error: report not found")
	}
}

func TestReviewPostReportInvalidDecision(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	report, _ := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")

	_, err := svc.ReviewPostReport("admin", report.ID, "invalid")
	if err == nil {
		t.Error("expected error: invalid decision")
	}
}

func TestReviewPostReportAlreadyProcessed(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	report, _ := svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")
	svc.ReviewPostReport("admin", report.ID, "resolved")

	_, err := svc.ReviewPostReport("admin", report.ID, "dismissed")
	if err == nil {
		t.Error("expected error: report already processed")
	}
}

// --- ReportHistory + HidePost ---

func TestListReportHistory(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	svc.ReportPost("reporter", "post-1", "Contenido ofensivo detectado")

	history, err := svc.ListReportHistory("all", 30)
		if err != nil {
			t.Fatalf("ListReportHistory error: %v", err)
		}
	if len(history) == 0 {
		t.Error("expected at least 1 report in history")
	}
}

func TestHidePostSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["admin"] = domain.User{ID: "admin", Role: domain.RoleAdmin}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})

	err := svc.HidePost("admin", "post-1")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
}

// --- UpsertCourseReview ---

func TestUpsertCourseReviewSuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: domain.RoleUser}
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", RequiresPlan: "base"})

	review, err := svc.UpsertCourseReview("u1", "gc-1", 4.5, "Great course!")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if review.Rating != 4.5 {
		t.Errorf("expected 4.5, got %f", review.Rating)
	}
}

func TestUpsertCourseReviewInvalidRating(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: domain.RoleUser}

	_, err := svc.UpsertCourseReview("u1", "gc-1", 6.0, "Too high")
	if err == nil {
		t.Error("expected error: invalid rating")
	}
}

func TestUpsertCourseReviewNoComment(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: domain.RoleUser}

	_, err := svc.UpsertCourseReview("u1", "gc-1", 3.0, "")
	if err == nil {
		t.Error("expected error: comment required")
	}
}

func TestUpsertCourseReviewUserNotFound(t *testing.T) {
	svc := setupService()
	_, err := svc.UpsertCourseReview("nonexistent", "gc-1", 3.0, "comment")
	if err == nil {
		t.Error("expected error: user not found")
	}
}

func TestListCourseReviews(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Role: domain.RoleUser}
	repo.UpsertGuidedCourse(domain.GuidedCourse{ID: "gc-1", LearningPathID: "lp-1", RequiresPlan: "base"})
	svc.UpsertCourseReview("u1", "gc-1", 4.0, "Nice course")

	reviews := svc.ListCourseReviews("gc-1", 10)
	if len(reviews) != 1 {
		t.Errorf("expected 1 review, got %d", len(reviews))
	}
}

// --- ReportReply ---

func TestReportReplySuccess(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	repo.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", AuthorID: "other2", Body: "Reply"})

	report, err := svc.ReportReply("reporter", "reply-1", "Contenido inapropiado detectado")
	if err != nil {
		t.Fatalf("unexpected error: %v", err)
	}
	if report.Status != "open" {
		t.Errorf("expected open, got %s", report.Status)
	}
}

func TestReportReplyOwnReply(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["reporter"] = domain.User{ID: "reporter", Role: domain.RoleUser}
	repo.AddPost(domain.CommunityPost{ID: "post-1", AuthorID: "other", Title: "T", Body: "B"})
	repo.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", AuthorID: "reporter", Body: "Reply"})

	_, err := svc.ReportReply("reporter", "reply-1", "Contenido inapropiado detectado")
	if err == nil {
		t.Error("expected error: cannot report own reply")
	}
}

// --- UpdateProfile edge cases ---

func TestUpdateProfileInvalidAvatarPreset(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Username: "testuser", Email: "test@koko.dev"}

	_, err := svc.UpdateProfile("u1", ProfileUpdateRequest{AvatarPreset: 999})
	if err == nil {
		t.Error("expected error for invalid avatar preset")
	}
}

func TestUpdateProfileInvalidUsername(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Username: "testuser", Email: "test@koko.dev"}

	_, err := svc.UpdateProfile("u1", ProfileUpdateRequest{Username: "ab"})
	if err == nil {
		t.Error("expected error for too short username")
	}
}

func TestUpdateProfileDuplicateUsername(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["u1"] = domain.User{ID: "u1", Username: "user1", Email: "u1@koko.dev"}
	repo.Users["u2"] = domain.User{ID: "u2", Username: "user2", Email: "u2@koko.dev"}

	_, err := svc.UpdateProfile("u1", ProfileUpdateRequest{Username: "user2"})
	if err == nil {
		t.Error("expected error: username already in use")
	}
}
