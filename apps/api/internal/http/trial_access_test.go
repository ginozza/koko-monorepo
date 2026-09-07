package http

import (
	"encoding/json"
	"fmt"
	"net/http"
	"strings"
	"testing"

	"koko/api/internal/domain"
	"koko/api/internal/mail"
	"koko/api/internal/repository"
	"koko/api/internal/usecase"
)

type trialRepository struct {
	*repository.MockRepository
	modules map[string]domain.Module
	lessons map[string]domain.Lesson
	content map[string]domain.ContentItem
}

func (r *trialRepository) GetModule(id string) (domain.Module, bool) {
	v, ok := r.modules[id]
	return v, ok
}
func (r *trialRepository) GetLesson(id string) (domain.Lesson, bool) {
	v, ok := r.lessons[id]
	return v, ok
}
func (r *trialRepository) GetContent(id string) (domain.ContentItem, bool) {
	v, ok := r.content[id]
	return v, ok
}

func TestTrialAccessEnforcedByAPI(t *testing.T) {
	repo := &trialRepository{repository.NewMockRepository(), map[string]domain.Module{}, map[string]domain.Lesson{}, map[string]domain.ContentItem{}}
	password, _ := usecase.HashPassword("StrongPassword#123")
	for _, plan := range []domain.Plan{domain.PlanFreeTrial, domain.PlanBase, domain.PlanPro, domain.PlanPlus} {
		id := string(plan)
		repo.SaveUser(domain.User{ID: id, Email: id + "@test.invalid", Username: id, Password: password, Role: domain.RoleUser, Plan: plan, IsActive: true, TrialSandboxCompleted: true})
	}
	trialCourse := usecase.TrialCourseID
	otherCourse := "other-course"
	for _, course := range []string{trialCourse, otherCourse} {
		// Deliberately reversed module IDs verify ordering uses Module.Order.
		repo.UpsertGuidedCourse(domain.GuidedCourse{ID: course, RequiresPlan: domain.PlanBase, ModuleIDs: []string{course + "-m2", course + "-m1"}})
		for i := 1; i <= 2; i++ {
			module, lesson := fmt.Sprintf("%s-m%d", course, i), fmt.Sprintf("%s-l%d", course, i)
			repo.modules[module] = domain.Module{ID: module, GuidedCourseID: course, Order: i, LessonIDs: []string{lesson}}
			repo.lessons[lesson] = domain.Lesson{ID: lesson, ModuleID: module, Theory: "private lesson theory", ContentIDs: []string{lesson + "-c1", lesson + "-c2"}}
			for _, id := range repo.lessons[lesson].ContentIDs {
				repo.content[id] = domain.ContentItem{ID: id, LessonID: lesson, Type: domain.ContentReading, ReadingContent: "private reading body"}
			}
		}
	}
	svc := usecase.NewPlatformService(repo, "test-secret", "http://executor.invalid", "", "", "", mail.NewMailer("", "", "", "", ""), usecase.PaymentConfig{})
	router := NewHandler(svc, "http://localhost:3000").Router()
	trial := authHeader(t, svc, "free_trial@test.invalid", "StrongPassword#123")
	for _, plan := range []string{"base", "pro", "plus"} {
		r := performRequest(router, "PATCH", "/auth/membership", trial, []byte(fmt.Sprintf(`{"plan":"%s"}`, plan)))
		if r.Code != 403 || !strings.Contains(r.Body.String(), "payment_required") {
			t.Fatalf("membership bypass: %d %s", r.Code, r.Body)
		}
		user, _ := repo.GetUser("free_trial")
		if user.Plan != domain.PlanFreeTrial {
			t.Fatal("membership changed without payment")
		}
	}

	// Class 1 of TrialCourseID is completely accessible (all activities: c1, c2)
	for _, path := range []string{"/lessons/" + trialCourse + "-l1", "/content/" + trialCourse + "-l1-c1", "/content/" + trialCourse + "-l1-c2"} {
		r := performRequest(router, http.MethodGet, path, trial, nil)
		if r.Code != 200 {
			t.Fatalf("trial class activity %s: %d %s", path, r.Code, r.Body)
		}
		if r.Header().Get("Cache-Control") != "private, no-store" {
			t.Fatal("learning content must not be cached")
		}
	}

	// Class 1 progress saving is allowed
	body := []byte(fmt.Sprintf(`{"classIndex":0,"pageIndex":0,"activityScores":{"%s-l1-c1":100}}`, trialCourse))
	if r := performRequest(router, http.MethodPut, "/progress/courses/"+trialCourse, trial, body); r.Code != 200 {
		t.Fatalf("first activity completion: %d %s", r.Code, r.Body)
	}

	for _, tc := range []struct{ method, path, body string }{
		{"GET", "/lessons/" + trialCourse + "-l2", ""},
		{"GET", "/content/" + trialCourse + "-l2-c1", ""},
		{"GET", "/lessons/" + otherCourse + "-l1", ""},
		{"GET", "/content/" + otherCourse + "-l1-c1", ""},
		{"POST", "/content/" + trialCourse + "-l2-c1/submit", `{"language":"python","code":"print(1)"}`},
		{"POST", "/content/invented/submit", `{"language":"python","code":"print(1)"}`},
		{"PUT", "/progress/courses/" + trialCourse, `{"classIndex":1}`},
		{"PUT", "/progress/courses/" + trialCourse, `{"pageIndex":2}`},
		{"PUT", "/progress/courses/" + trialCourse, `{"viewMode":"exam"}`},
		{"PUT", "/progress/courses/" + trialCourse, `{"completed":true}`},
		{"PUT", "/progress/courses/" + otherCourse, `{"classIndex":0}`},
		{"GET", "/lab/catalog", ""},
		{"POST", "/lab/unlock/any", "{}"},
		{"POST", "/lab/execute/any", "{}"},
		{"POST", "/lab/hint/any", "{}"},
	} {
		t.Run(tc.method+tc.path+tc.body, func(t *testing.T) {
			r := performRequest(router, tc.method, tc.path, trial, []byte(tc.body))
			if r.Code != 403 || !strings.Contains(r.Body.String(), "upgrade_required") {
				t.Fatalf("expected upgrade_required: %d %s", r.Code, r.Body)
			}
		})
	}
	for _, path := range []string{"/lessons/" + trialCourse + "-l1", "/content/" + trialCourse + "-l1-c1"} {
		if r := performRequest(router, "GET", path, "", nil); r.Code != 401 {
			t.Fatalf("anonymous bypass: %d", r.Code)
		}
	}
	for _, plan := range []string{"base", "pro", "plus"} {
		auth := authHeader(t, svc, plan+"@test.invalid", "StrongPassword#123")
		for _, path := range []string{"/lessons/" + trialCourse + "-l2", "/content/" + trialCourse + "-l1-c2", "/lab/catalog"} {
			if r := performRequest(router, "GET", path, auth, nil); r.Code != 200 {
				t.Fatalf("paid %s %s: %d", plan, path, r.Code)
			}
		}
	}
	lesson := repo.lessons[trialCourse+"-l1"]
	lesson.VideoURL = "https://example.org/video.mp4"
	repo.lessons[lesson.ID] = lesson
	// TrialContentAllowed is false for otherCourse
	if svc.TrialContentAllowed(otherCourse + "-l1-c1") {
		t.Fatal("content of other course must be locked")
	}
}

func TestCreatedCommunityPostsAndRepliesHaveDistinctUsableIDs(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	ids := map[string]bool{}
	for i := 0; i < 2; i++ {
		r := performRequest(fx.router, "POST", "/community/posts", auth, []byte(`{"title":"Hilo de prueba","body":"Contenido de prueba","category":"general"}`))
		if r.Code != 201 {
			t.Fatalf("create: %d %s", r.Code, r.Body)
		}
		var post domain.CommunityPost
		if err := json.Unmarshal(r.Body.Bytes(), &post); err != nil {
			t.Fatal(err)
		}
		if post.ID == "" || ids[post.ID] {
			t.Fatal("missing or duplicate post ID")
		}
		ids[post.ID] = true
		if got := performRequest(fx.router, "GET", "/community/posts/"+post.ID, "", nil); got.Code != 200 {
			t.Fatalf("open created thread: %d", got.Code)
		}
		for j := 0; j < 2; j++ {
			reply, err := fx.service.CreatePostReply("u-base", post.ID, "Una respuesta")
			if err != nil {
				t.Fatal(err)
			}
			if reply.ID == "" || ids[reply.ID] {
				t.Fatal("missing or duplicate reply ID")
			}
			ids[reply.ID] = true
		}
	}
}
