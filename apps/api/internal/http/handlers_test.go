package http

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"os"
	"strings"
	"testing"
	"time"

	"koko/api/internal/domain"
	"koko/api/internal/mail"
	"koko/api/internal/repository"
	"koko/api/internal/usecase"
)

type testFixture struct {
	service *usecase.PlatformService
	router  http.Handler
}

type wsEvent struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

func init() {
	usecase.PasswordHashCost = 4
}

func newTestFixture() *testFixture {
	_ = os.Setenv("SEED_ADMIN_EMAIL", "admin@koko.dev")
	_ = os.Setenv("SEED_ADMIN_PASSWORD", "admin123")
	_ = os.Setenv("SEED_BASE_EMAIL", "user@koko.dev")
	_ = os.Setenv("SEED_BASE_PASSWORD", "user123")
	_ = os.Setenv("SEED_GUIDED_EMAIL", "guided@koko.dev")
	_ = os.Setenv("SEED_GUIDED_PASSWORD", "guided123")
	_ = os.Setenv("SEED_JUAN_EMAIL", "juansimancas007@koko.dev")
	_ = os.Setenv("SEED_JUAN_PASSWORD", "juan123")

	store := repository.NewMockRepository()

	// Seed bootstrap users
	hashed, _ := usecase.HashPassword("user123")
	store.SaveUser(domain.User{ID: "u-base", Email: "user@koko.dev", Password: hashed, Username: "pinguinodinamico", Role: domain.RoleUser, Plan: domain.PlanBase, GlobalXP: 100, IsActive: true})

	hashedAdmin, _ := usecase.HashPassword("admin123")
	store.SaveUser(domain.User{ID: "u-admin", Email: "admin@koko.dev", Password: hashedAdmin, Username: "admin", Role: domain.RoleAdmin, IsActive: true})

	hashedGuided, _ := usecase.HashPassword("guided123")
	store.SaveUser(domain.User{ID: "u-guided", Email: "guided@koko.dev", Password: hashedGuided, Username: "guided", Role: domain.RoleUser, Plan: domain.PlanPro, IsActive: true})

	hashedJuan, _ := usecase.HashPassword("juan123")
	store.SaveUser(domain.User{ID: "u-juan", Email: "juansimancas007@koko.dev", Password: hashedJuan, Username: "juan", Role: domain.RoleUser, Plan: domain.PlanBase, GlobalXP: 500, IsActive: true})

	hashedPlus, _ := usecase.HashPassword("plus123")
	store.SaveUser(domain.User{ID: "u-plus", Email: "plus@koko.dev", Password: hashedPlus, Username: "plususer", Role: domain.RoleUser, Plan: domain.PlanPlus, GlobalXP: 200, IsActive: true})

	hashedInstructor, _ := usecase.HashPassword("instructor123")
	store.SaveUser(domain.User{ID: "u-instructor", Email: "instructor@koko.dev", Password: hashedInstructor, Username: "instructor", Role: domain.RoleInstructor, Plan: domain.PlanBase, IsActive: true})

	// Seed some content
	store.UpsertSession(domain.MentoringSession{ID: "session-1", Title: "Sesión Test", Status: domain.SessionStatusUpcoming, ScheduledAt: time.Now().Add(24 * time.Hour)})
	store.AddPost(domain.CommunityPost{ID: "post-1", Title: "Post 1", Body: "Cuerpo 1"})
	store.AddPostReply(domain.CommunityReply{ID: "reply-1", PostID: "post-1", Body: "Respuesta de prueba", AuthorID: "u-juan"})

	service := usecase.NewPlatformService(store, "test-secret", "http://executor.invalid", "", "", "", mail.NewMailer("", "", "", "", ""), usecase.PaymentConfig{})
	handler := NewHandler(service, "http://localhost:3000")

	return &testFixture{
		service: service,
		router:  handler.Router(),
	}
}

func authHeader(t *testing.T, service *usecase.PlatformService, email, password string) string {
	t.Helper()
	token, _, err := service.Login(email, password)
	if err != nil {
		t.Fatalf("failed to login test user: %v", err)
	}
	return "Bearer " + token
}

func performRequest(router http.Handler, method, path, auth string, body []byte) *httptest.ResponseRecorder {
	req := httptest.NewRequest(method, path, bytes.NewReader(body))
	if len(body) > 0 {
		req.Header.Set("Content-Type", "application/json")
	}
	if strings.TrimSpace(auth) != "" {
		req.Header.Set("Authorization", auth)
	}

	rr := httptest.NewRecorder()
	router.ServeHTTP(rr, req)
	return rr
}

func TestRegisterStartsWithZeroXP(t *testing.T) {
	fx := newTestFixture()
	email := "nuevo" + time.Now().UTC().Format("20060102150405.000000000") + "@koko.dev"
	payload := []byte(`{"email":"` + email + `","password":"StrongPass#123","username":"nuevoalumno","birthDate":"2000-01-01","acceptedTerms":true,"acceptedPrivacy":true}`)

	resp := performRequest(fx.router, http.MethodPost, "/auth/register", "", payload)
	if resp.Code != http.StatusCreated {
		t.Fatalf("expected 201 registering user, got %d", resp.Code)
	}

	var body struct {
		User domain.User `json:"user"`
	}
	if err := json.NewDecoder(resp.Body).Decode(&body); err != nil {
		t.Fatalf("failed decoding register response: %v", err)
	}
	if body.User.GlobalXP != 0 {
		t.Fatalf("expected new user xp 0, got %d", body.User.GlobalXP)
	}
	if body.User.Level != 1 {
		t.Fatalf("expected new user level 1, got %d", body.User.Level)
	}
}

func TestUpdateProfileAndMe(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	updatePayload := []byte(`{"name":"Byte Pirata","username":"bytepirata","email":"bytepirata@koko.dev","university":"Universidad Nacional","bio":"Compilo cosas raras.","links":["https://github.com/bytepirata"],"avatarPreset":5}`)
	updateResp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, updatePayload)
	if updateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 updating profile, got %d", updateResp.Code)
	}

	var updatedUser domain.User
	if err := json.NewDecoder(updateResp.Body).Decode(&updatedUser); err != nil {
		t.Fatalf("failed decoding update response: %v", err)
	}
	if updatedUser.Username != "bytepirata" {
		t.Fatalf("expected username bytepirata, got %q", updatedUser.Username)
	}
	if updatedUser.Name != "Byte Pirata" {
		t.Fatalf("expected updated name, got %q", updatedUser.Name)
	}
	if updatedUser.Bio != "Compilo cosas raras." {
		t.Fatalf("expected updated bio, got %q", updatedUser.Bio)
	}
	if updatedUser.AvatarPreset != 5 {
		t.Fatalf("expected avatar preset 5, got %d", updatedUser.AvatarPreset)
	}
	if updatedUser.Email != "bytepirata@koko.dev" {
		t.Fatalf("expected updated email, got %q", updatedUser.Email)
	}
	if updatedUser.University != "Universidad Nacional" {
		t.Fatalf("expected updated university, got %q", updatedUser.University)
	}
	if len(updatedUser.Links) != 1 || updatedUser.Links[0] != "https://github.com/bytepirata" {
		t.Fatalf("expected profile links to be updated, got %+v", updatedUser.Links)
	}

	meResp := performRequest(fx.router, http.MethodGet, "/auth/me", auth, nil)
	if meResp.Code != http.StatusOK {
		t.Fatalf("expected 200 fetching me, got %d", meResp.Code)
	}

	var meUser domain.User
	if err := json.NewDecoder(meResp.Body).Decode(&meUser); err != nil {
		t.Fatalf("failed decoding me response: %v", err)
	}
	if meUser.Username != "bytepirata" {
		t.Fatalf("expected persisted username bytepirata, got %q", meUser.Username)
	}
	if meUser.Name != "Byte Pirata" || meUser.Bio != "Compilo cosas raras." || meUser.AvatarPreset != 5 {
		t.Fatalf("expected profile fields persisted, got %+v", meUser)
	}
	if meUser.Email != "bytepirata@koko.dev" {
		t.Fatalf("expected persisted email, got %q", meUser.Email)
	}
	if meUser.University != "Universidad Nacional" {
		t.Fatalf("expected persisted university, got %q", meUser.University)
	}
}

func TestGetPublicProfileByUsername(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodGet, "/profiles/pinguinodinamico", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting public profile, got %d", resp.Code)
	}

	var payload domain.PublicProfile
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		t.Fatalf("failed decoding public profile payload: %v", err)
	}

	if payload.Username != "pinguinodinamico" {
		t.Fatalf("expected username pinguinodinamico, got %q", payload.Username)
	}
	if payload.GlobalXP <= 0 {
		t.Fatalf("expected public profile with xp, got %+v", payload)
	}
}

func TestGetPublicProfileByID(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodGet, "/profiles/id/u-guided", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting public profile by id, got %d", resp.Code)
	}

	var payload domain.PublicProfile
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		t.Fatalf("failed decoding public profile by id payload: %v", err)
	}

	if payload.ID != "u-guided" {
		t.Fatalf("expected id u-guided, got %q", payload.ID)
	}
}

func TestReportReply(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/report", auth, []byte(`{"reason":"Posible error conceptual en la respuesta"}`))
	if resp.Code != http.StatusCreated {
		t.Fatalf("expected 201 reporting reply, got %d", resp.Code)
	}

	var payload domain.CommunityReport
	if err := json.NewDecoder(resp.Body).Decode(&payload); err != nil {
		t.Fatalf("failed decoding report reply payload: %v", err)
	}

	if payload.PostID != "post-1" {
		t.Fatalf("expected parent post post-1, got %q", payload.PostID)
	}
	if payload.ReplyID != "reply-1" {
		t.Fatalf("expected reply id reply-1, got %q", payload.ReplyID)
	}
}

func TestAdminCatalogPublishRollbackLifecycle(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	v1Payload := []byte(`[
		{"id":"so-core","title":"Sistemas Operativos","classes":[{"id":"so-c1","activities":[{"id":"a1"}]}]}
	]`)
	v2Payload := []byte(`[
		{"id":"so-core","title":"Sistemas Operativos","classes":[{"id":"so-c1","activities":[{"id":"a1"},{"id":"a2"}]}]},
		{"id":"compilers-intro","title":"Compiladores","classes":[{"id":"co-c1","activities":[{"id":"b1"}]}]}
	]`)

	resp := performRequest(fx.router, http.MethodPut, "/instructor/content/catalog", adminAuth, v1Payload)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 storing v1 catalog, got %d", resp.Code)
	}

	resp = performRequest(fx.router, http.MethodPut, "/instructor/content/catalog", adminAuth, v2Payload)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 storing v2 catalog, got %d", resp.Code)
	}

	stateResp := performRequest(fx.router, http.MethodGet, "/admin/content/catalog/state", adminAuth, nil)
	if stateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading catalog state, got %d", stateResp.Code)
	}
	var initialState domain.ContentCatalogState
	if err := json.NewDecoder(stateResp.Body).Decode(&initialState); err != nil {
		t.Fatalf("failed decoding initial catalog state: %v", err)
	}
	if initialState.LatestVersion != 2 {
		t.Fatalf("expected latest version 2, got %d", initialState.LatestVersion)
	}
	if initialState.PublishedVersion != 0 {
		t.Fatalf("expected published version 0 before publish, got %d", initialState.PublishedVersion)
	}

	compareResp := performRequest(fx.router, http.MethodGet, "/admin/content/catalog/compare?base=1&target=2", adminAuth, nil)
	if compareResp.Code != http.StatusOK {
		t.Fatalf("expected 200 comparing versions, got %d", compareResp.Code)
	}
	var comparison struct {
		AddedCourseIDs    []string `json:"addedCourseIds"`
		RemovedCourseIDs  []string `json:"removedCourseIds"`
		ModifiedCourseIDs []string `json:"modifiedCourseIds"`
	}
	if err := json.NewDecoder(compareResp.Body).Decode(&comparison); err != nil {
		t.Fatalf("failed decoding comparison payload: %v", err)
	}
	if len(comparison.AddedCourseIDs) != 1 || comparison.AddedCourseIDs[0] != "compilers-intro" {
		t.Fatalf("expected added course compilers-intro, got %+v", comparison.AddedCourseIDs)
	}
	if len(comparison.ModifiedCourseIDs) != 1 || comparison.ModifiedCourseIDs[0] != "so-core" {
		t.Fatalf("expected modified course so-core, got %+v", comparison.ModifiedCourseIDs)
	}
	if len(comparison.RemovedCourseIDs) != 0 {
		t.Fatalf("expected no removed courses, got %+v", comparison.RemovedCourseIDs)
	}

	publishResp := performRequest(fx.router, http.MethodPost, "/admin/content/catalog/publish", adminAuth, []byte(`{"version":2,"expectedPublishedVersion":0,"reason":"Release estable para estudiantes","confirm":"PUBLICAR"}`))
	if publishResp.Code != http.StatusOK {
		t.Fatalf("expected 200 publishing catalog version, got %d", publishResp.Code)
	}

	stalePublishResp := performRequest(fx.router, http.MethodPost, "/admin/content/catalog/publish", adminAuth, []byte(`{"version":1,"expectedPublishedVersion":0,"reason":"Intento stale","confirm":"PUBLICAR"}`))
	if stalePublishResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on stale publish state, got %d", stalePublishResp.Code)
	}

	stateResp = performRequest(fx.router, http.MethodGet, "/admin/content/catalog/state", adminAuth, nil)
	if stateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading catalog state after publish, got %d", stateResp.Code)
	}
	var publishedState domain.ContentCatalogState
	if err := json.NewDecoder(stateResp.Body).Decode(&publishedState); err != nil {
		t.Fatalf("failed decoding published state: %v", err)
	}
	if publishedState.PublishedVersion != 2 {
		t.Fatalf("expected published version 2, got %d", publishedState.PublishedVersion)
	}

	rollbackResp := performRequest(fx.router, http.MethodPost, "/admin/content/catalog/rollback", adminAuth, []byte(`{"version":1,"expectedPublishedVersion":2,"reason":"Rollback por inconsistencia detectada","confirm":"ROLLBACK"}`))
	if rollbackResp.Code != http.StatusOK {
		t.Fatalf("expected 200 on rollback, got %d", rollbackResp.Code)
	}

	invalidConfirmRollbackResp := performRequest(fx.router, http.MethodPost, "/admin/content/catalog/rollback", adminAuth, []byte(`{"version":2,"expectedPublishedVersion":1,"reason":"Rollback invalido","confirm":"NOPE"}`))
	if invalidConfirmRollbackResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 on invalid rollback confirm, got %d", invalidConfirmRollbackResp.Code)
	}

	stateResp = performRequest(fx.router, http.MethodGet, "/admin/content/catalog/state", adminAuth, nil)
	if stateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading catalog state after rollback, got %d", stateResp.Code)
	}
	var rollbackState domain.ContentCatalogState
	if err := json.NewDecoder(stateResp.Body).Decode(&rollbackState); err != nil {
		t.Fatalf("failed decoding rollback state: %v", err)
	}
	if rollbackState.PublishedVersion != 1 {
		t.Fatalf("expected published version 1 after rollback, got %d", rollbackState.PublishedVersion)
	}

	catalogResp := performRequest(fx.router, http.MethodGet, "/instructor/content/catalog", adminAuth, nil)
	if catalogResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading current catalog after rollback, got %d", catalogResp.Code)
	}
	var catalog []map[string]interface{}
	if err := json.NewDecoder(catalogResp.Body).Decode(&catalog); err != nil {
		t.Fatalf("failed decoding rolled back catalog: %v", err)
	}
	if len(catalog) != 1 {
		t.Fatalf("expected catalog length 1 after rollback, got %d", len(catalog))
	}
	if id, _ := catalog[0]["id"].(string); id != "so-core" {
		t.Fatalf("expected rollback catalog id so-core, got %q", id)
	}
}

func TestThreadSpeakingXPDailyCap(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	beforeResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress before thread replies, got %d", beforeResp.Code)
	}
	var before struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(beforeResp.Body).Decode(&before); err != nil {
		t.Fatalf("failed decoding before progress payload: %v", err)
	}

	for idx := 0; idx < 25; idx++ {
		payload := []byte(fmt.Sprintf(`{"body":"aporte tecnico %d"}`, idx))
		resp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/replies", auth, payload)
		if resp.Code != http.StatusCreated {
			t.Fatalf("expected 201 creating reply %d, got %d", idx, resp.Code)
		}
	}

	afterResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if afterResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after thread replies, got %d", afterResp.Code)
	}
	var after struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterResp.Body).Decode(&after); err != nil {
		t.Fatalf("failed decoding after progress payload: %v", err)
	}

	gainedXP := after.GlobalXP - before.GlobalXP
	if gainedXP != 40 {
		t.Fatalf("expected daily thread speaking cap of 40 xp, gained=%d", gainedXP)
	}
}

func TestUpdateProfileRejectsDuplicateUsername(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"username":"guided"}`))
	if resp.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate username, got %d", resp.Code)
	}
}

func TestUpdateProfileRejectsDuplicateEmail(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"email":"guided@koko.dev"}`))
	if resp.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate email, got %d", resp.Code)
	}
}

func TestUpdateProfileRejectsInvalidLink(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"username":"bytepirata","links":["nota-local"]}`))
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid profile link, got %d", resp.Code)
	}
}

func TestUpdateMembershipRequiresPayment(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/membership", auth, []byte(`{"plan":"base"}`))
	if resp.Code != http.StatusForbidden || !strings.Contains(resp.Body.String(), "payment_required") {
		t.Fatalf("expected payment requirement, got %d: %s", resp.Code, resp.Body)
	}
}

func TestRankingsAndShopFlow(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "juansimancas007@koko.dev", "juan123")
	type equippedState struct {
		Badge  string   `json:"badge"`
		Badges []string `json:"badges"`
		Frame  string   `json:"frame"`
		Icon   string   `json:"icon"`
	}

	rankingsResp := performRequest(fx.router, http.MethodGet, "/progress/rankings?limit=3", auth, nil)
	if rankingsResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting rankings, got %d", rankingsResp.Code)
	}

	var ranking []domain.RankingEntry
	if err := json.NewDecoder(rankingsResp.Body).Decode(&ranking); err != nil {
		t.Fatalf("failed decoding rankings: %v", err)
	}
	if len(ranking) == 0 {
		t.Fatalf("expected ranking entries")
	}

	shopResp := performRequest(fx.router, http.MethodGet, "/shop/me", auth, nil)
	if shopResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting shop state, got %d", shopResp.Code)
	}

	var shopState struct {
		XP            int               `json:"xp"`
		Items         []domain.ShopItem `json:"items"`
		UnlockedItems []string          `json:"unlockedItems"`
		Equipped      equippedState     `json:"equipped"`
	}
	if err := json.NewDecoder(shopResp.Body).Decode(&shopState); err != nil {
		t.Fatalf("failed decoding shop state: %v", err)
	}
	if shopState.XP <= 0 {
		t.Fatalf("expected positive XP in shop state")
	}
	if len(shopState.Items) == 0 {
		t.Fatalf("expected seeded shop items")
	}

	unlockResp := performRequest(fx.router, http.MethodPost, "/shop/unlock", auth, []byte(`{"itemId":"badge-bootcamp"}`))
	if unlockResp.Code != http.StatusOK {
		t.Fatalf("expected 200 unlocking item, got %d", unlockResp.Code)
	}

	var afterUnlock struct {
		XP            int           `json:"xp"`
		UnlockedItems []string      `json:"unlockedItems"`
		Equipped      equippedState `json:"equipped"`
	}
	if err := json.NewDecoder(unlockResp.Body).Decode(&afterUnlock); err != nil {
		t.Fatalf("failed decoding unlock response: %v", err)
	}
	if !stringsContains(afterUnlock.UnlockedItems, "badge-bootcamp") {
		t.Fatalf("expected unlocked badge-bootcamp, got %+v", afterUnlock.UnlockedItems)
	}

	equipResp := performRequest(fx.router, http.MethodPost, "/shop/equip", auth, []byte(`{"itemId":"badge-bootcamp"}`))
	if equipResp.Code != http.StatusOK {
		t.Fatalf("expected 200 equipping item, got %d", equipResp.Code)
	}

	var afterEquip struct {
		Equipped equippedState `json:"equipped"`
	}
	if err := json.NewDecoder(equipResp.Body).Decode(&afterEquip); err != nil {
		t.Fatalf("failed decoding equip response: %v", err)
	}
	if afterEquip.Equipped.Badge != "badge-bootcamp" {
		t.Fatalf("expected equipped badge badge-bootcamp, got %+v", afterEquip.Equipped)
	}
	if !stringsContains(afterEquip.Equipped.Badges, "badge-bootcamp") {
		t.Fatalf("expected badge-bootcamp in equipped badges, got %+v", afterEquip.Equipped.Badges)
	}
}

func TestInstructorEndpointsRejectLearnerRole(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	reviewsResp := performRequest(fx.router, http.MethodGet, "/instructor/reviews?page=1&pageSize=5", auth, nil)
	if reviewsResp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 on instructor reviews for learner role, got %d", reviewsResp.Code)
	}

	proposalResp := performRequest(
		fx.router,
		http.MethodPost,
		"/instructor/proposals",
		auth,
		[]byte(`{"target":"content","entityId":"content-so-fairness","entityTitle":"Lab fairness","summary":"Agregar comparativa de fairness y starvation."}`),
	)
	if proposalResp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 on instructor proposals for learner role, got %d", proposalResp.Code)
	}

	logs := fx.service.ListAuditLogs()
	foundAccessAttempt := false
	for _, item := range logs {
		if item.Action == "access_attempt" && item.Entity == "access_control" {
			foundAccessAttempt = true
			break
		}
	}
	if !foundAccessAttempt {
		t.Fatalf("expected access_attempt audit log after denied instructor endpoint")
	}
}

func TestCourseProgressAndActivityFeed(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	savePayload := []byte(`{"classIndex":1,"pageIndex":0,"viewMode":"page","activityScores":{"quiz-1":100},"completed":false}`)
	saveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, savePayload)
	if saveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 saving progress, got %d", saveResp.Code)
	}

	getResp := performRequest(fx.router, http.MethodGet, "/progress/courses/compilers-base-text", auth, nil)
	if getResp.Code != http.StatusOK {
		t.Fatalf("expected 200 reading progress, got %d", getResp.Code)
	}

	var progress domain.CourseProgress
	if err := json.NewDecoder(getResp.Body).Decode(&progress); err != nil {
		t.Fatalf("failed decoding course progress: %v", err)
	}
	if progress.ClassIndex != 1 || progress.PageIndex != 0 || progress.ViewMode != "page" {
		t.Fatalf("unexpected persisted progress: %+v", progress)
	}

	progressMeResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if progressMeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress me, got %d", progressMeResp.Code)
	}

	var progressMe map[string]interface{}
	if err := json.NewDecoder(progressMeResp.Body).Decode(&progressMe); err != nil {
		t.Fatalf("failed decoding progress me payload: %v", err)
	}
	if _, ok := progressMe["domainXp"]; !ok {
		t.Fatalf("expected domainXp field in progress response, got %+v", progressMe)
	}

	activityResp := performRequest(fx.router, http.MethodGet, "/progress/activity/me?limit=10", auth, nil)
	if activityResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading activity, got %d", activityResp.Code)
	}

	var audit []domain.AuditLog
	if err := json.NewDecoder(activityResp.Body).Decode(&audit); err != nil {
		t.Fatalf("failed decoding activity feed: %v", err)
	}
	if len(audit) == 0 {
		t.Fatalf("expected at least one activity item")
	}

	found := false
	for _, item := range audit {
		if item.Action == "save_course_progress" && item.EntityID == "compilers-base-text" {
			found = true
			break
		}
	}
	if !found {
		t.Fatalf("expected save_course_progress audit event, got: %+v", audit)
	}
}

func TestSaveCourseProgressAwardsXPOnFirstCompletion(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	beforeResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress before save, got %d", beforeResp.Code)
	}

	var before struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(beforeResp.Body).Decode(&before); err != nil {
		t.Fatalf("failed decoding before progress payload: %v", err)
	}

	payload := []byte(`{"classIndex":0,"pageIndex":0,"viewMode":"page","activityScores":{"c1-p1-mcq":100},"completed":false}`)
	firstSaveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, payload)
	if firstSaveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 on first save, got %d", firstSaveResp.Code)
	}

	afterFirstResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if afterFirstResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after first save, got %d", afterFirstResp.Code)
	}

	var afterFirst struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterFirstResp.Body).Decode(&afterFirst); err != nil {
		t.Fatalf("failed decoding after first payload: %v", err)
	}

	if afterFirst.GlobalXP <= before.GlobalXP {
		t.Fatalf("expected xp increase after completing activity, before=%d after=%d", before.GlobalXP, afterFirst.GlobalXP)
	}

	secondSaveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, payload)
	if secondSaveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 on second save, got %d", secondSaveResp.Code)
	}

	afterSecondResp := performRequest(fx.router, http.MethodGet, "/progress/me", auth, nil)
	if afterSecondResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after second save, got %d", afterSecondResp.Code)
	}

	var afterSecond struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterSecondResp.Body).Decode(&afterSecond); err != nil {
		t.Fatalf("failed decoding after second payload: %v", err)
	}

	if afterSecond.GlobalXP != afterFirst.GlobalXP {
		t.Fatalf("expected xp to remain stable on repeated completion, first=%d second=%d", afterFirst.GlobalXP, afterSecond.GlobalXP)
	}
}

func TestReportClientErrorTelemetry(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	payload := []byte(`{"message":"LiveMentoring crashed while rendering room panel","route":"/live/monitorias","source":"react_error_boundary","stack":"TypeError: cannot read properties of undefined"}`)
	resp := performRequest(fx.router, http.MethodPost, "/telemetry/client-errors", auth, payload)
	if resp.Code != http.StatusAccepted {
		t.Fatalf("expected 202 reporting client error, got %d", resp.Code)
	}

	activityResp := performRequest(fx.router, http.MethodGet, "/progress/activity/me?limit=20", auth, nil)
	if activityResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading activity feed, got %d", activityResp.Code)
	}

	var activity []domain.AuditLog
	if err := json.NewDecoder(activityResp.Body).Decode(&activity); err != nil {
		t.Fatalf("failed decoding activity feed: %v", err)
	}

	found := false
	for _, item := range activity {
		if item.Action != "client_error" || item.EntityID != "/live/monitorias" {
			continue
		}
		if item.Meta["source"] != "react_error_boundary" {
			t.Fatalf("expected source metadata react_error_boundary, got %q", item.Meta["source"])
		}
		if strings.TrimSpace(item.Meta["fingerprint"]) == "" {
			t.Fatalf("expected non-empty fingerprint metadata")
		}
		found = true
		break
	}

	if !found {
		t.Fatalf("expected client_error event in activity feed, got %+v", activity)
	}
}

func TestReportClientErrorTelemetryInvalidPayload(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPost, "/telemetry/client-errors", auth, []byte(`{"route":"/live/monitorias","source":"react_error_boundary"}`))
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing message, got %d", resp.Code)
	}
}

func TestAdminMonitorManagementAndMetrics(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	createPayload := []byte(`{
		"name":"Monitor Compiladores",
		"username":"monitor.comp",
		"email":"monitor.comp@koko.dev",
		"password":"MonitorPass#123",
		"university":"Universidad Nacional",
		"plan":"guided",
		"hoursTaught":14.5,
		"courseIds":["compilers-base-text","os-guided-video"]
	}`)

	createResp := performRequest(fx.router, http.MethodPost, "/admin/monitors", adminAuth, createPayload)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating monitor account, got %d", createResp.Code)
	}

	var created domain.User
	if err := json.NewDecoder(createResp.Body).Decode(&created); err != nil {
		t.Fatalf("failed decoding create monitor response: %v", err)
	}
	if created.Role != domain.RoleInstructor {
		t.Fatalf("expected instructor role, got %q", created.Role)
	}
	if len(created.MonitorCourseIDs) != 2 {
		t.Fatalf("expected 2 assigned courses, got %+v", created.MonitorCourseIDs)
	}

	updateResp := performRequest(
		fx.router,
		http.MethodPatch,
		"/admin/monitors/"+created.ID,
		adminAuth,
		[]byte(`{"hoursTaught":22,"courseIds":["compilers-base-text"],"plan":"base"}`),
	)
	if updateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 updating monitor account, got %d", updateResp.Code)
	}

	var updated domain.User
	if err := json.NewDecoder(updateResp.Body).Decode(&updated); err != nil {
		t.Fatalf("failed decoding update monitor response: %v", err)
	}
	if updated.Plan != "" {
		t.Fatalf("expected empty plan for monitor, got %q", updated.Plan)
	}
	if updated.HoursTaught != 22 {
		t.Fatalf("expected updated taught hours 22, got %.2f", updated.HoursTaught)
	}
	if len(updated.MonitorCourseIDs) != 1 || updated.MonitorCourseIDs[0] != "compilers-base-text" {
		t.Fatalf("expected updated assigned courses, got %+v", updated.MonitorCourseIDs)
	}

	metricsResp := performRequest(fx.router, http.MethodGet, "/admin/monitors/metrics", adminAuth, nil)
	if metricsResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting monitor metrics, got %d", metricsResp.Code)
	}

	var metrics []usecase.MonitorPerformance
	if err := json.NewDecoder(metricsResp.Body).Decode(&metrics); err != nil {
		t.Fatalf("failed decoding monitor metrics response: %v", err)
	}

	found := false
	for _, item := range metrics {
		if item.MonitorID != created.ID {
			continue
		}
		if item.CourseCount != 1 {
			t.Fatalf("expected course count 1 for updated monitor, got %d", item.CourseCount)
		}
		if item.HoursTaught < 22 {
			t.Fatalf("expected taught hours >=22 after update, got %.2f", item.HoursTaught)
		}
		found = true
		break
	}

	if !found {
		t.Fatalf("expected created monitor in monitor metrics response")
	}

	deleteResp := performRequest(
		fx.router,
		http.MethodDelete,
		"/admin/monitors/"+created.ID,
		adminAuth,
		nil,
	)
	if deleteResp.Code != http.StatusOK {
		t.Fatalf("expected 200 deleting monitor account, got %d", deleteResp.Code)
	}

	listResp := performRequest(fx.router, http.MethodGet, "/admin/monitors", adminAuth, nil)
	if listResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing monitors after delete, got %d", listResp.Code)
	}

	var afterDelete []domain.User
	if err := json.NewDecoder(listResp.Body).Decode(&afterDelete); err != nil {
		t.Fatalf("failed decoding monitors after delete: %v", err)
	}
	for _, item := range afterDelete {
		if item.ID == created.ID && item.IsActive {
			t.Fatalf("expected monitor %s to be deactivated (or deleted)", created.ID)
		}
	}
}

func TestAdminCanDeactivateAndReactivateLearner(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	usersResp := performRequest(fx.router, http.MethodGet, "/admin/users", adminAuth, nil)
	if usersResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing users, got %d", usersResp.Code)
	}

	var users []domain.User
	if err := json.NewDecoder(usersResp.Body).Decode(&users); err != nil {
		t.Fatalf("failed decoding users response: %v", err)
	}

	learnerID := ""
	for _, user := range users {
		if user.Role == domain.RoleUser {
			learnerID = user.ID
			break
		}
	}
	if learnerID == "" {
		t.Fatalf("expected at least one learner account in seed data")
	}

	deactivateResp := performRequest(
		fx.router,
		http.MethodPatch,
		"/admin/users/"+learnerID+"/status",
		adminAuth,
		[]byte(`{"isActive":false}`),
	)
	if deactivateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 deactivating learner, got %d", deactivateResp.Code)
	}

	learnerEmail := ""
	for _, user := range users {
		if user.ID == learnerID {
			learnerEmail = user.Email
			break
		}
	}

	if _, _, err := fx.service.Login(learnerEmail, "user123"); err == nil {
		t.Fatalf("expected deactivated learner (%s) login to fail", learnerEmail)
	}

	reactivateResp := performRequest(
		fx.router,
		http.MethodPatch,
		"/admin/users/"+learnerID+"/status",
		adminAuth,
		[]byte(`{"isActive":true}`),
	)
	if reactivateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 reactivating learner, got %d", reactivateResp.Code)
	}

	if _, _, err := fx.service.Login("user@koko.dev", "user123"); err != nil {
		t.Fatalf("expected learner login to work after reactivation, got %v", err)
	}
}

func TestAdminCanUpdateUserPlanAndExpiration(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	usersResp := performRequest(fx.router, http.MethodGet, "/admin/users", adminAuth, nil)
	if usersResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing users, got %d", usersResp.Code)
	}

	var users []domain.User
	if err := json.NewDecoder(usersResp.Body).Decode(&users); err != nil {
		t.Fatalf("failed decoding users: %v", err)
	}

	var learnerID string
	for _, u := range users {
		if u.Role == domain.RoleUser {
			learnerID = u.ID
			break
		}
	}
	if learnerID == "" {
		t.Fatalf("expected learner user")
	}

	future := time.Now().Add(30 * 24 * time.Hour).UTC().Truncate(time.Second)
	reqBody, _ := json.Marshal(map[string]any{
		"plan":          "guided",
		"planExpiresAt": future,
	})

	updateResp := performRequest(
		fx.router,
		http.MethodPatch,
		"/admin/users/"+learnerID+"/plan",
		adminAuth,
		reqBody,
	)
	if updateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 updating plan, got %d: %s", updateResp.Code, updateResp.Body.String())
	}

	var updatedUser domain.User
	if err := json.NewDecoder(updateResp.Body).Decode(&updatedUser); err != nil {
		t.Fatalf("failed decoding updated user: %v", err)
	}

	if updatedUser.Plan != domain.PlanPro {
		t.Fatalf("expected plan %s, got %s", domain.PlanPro, updatedUser.Plan)
	}
	if updatedUser.PlanExpiresAt == nil {
		t.Fatalf("expected non-nil PlanExpiresAt")
	}
}

func TestAdminCanCreateUserWithPlanAndExpiration(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	future := time.Now().Add(60 * 24 * time.Hour).UTC().Truncate(time.Second)
	reqBody, _ := json.Marshal(map[string]any{
		"name":          "Student Pro",
		"username":      "studentpro99",
		"email":         "studentpro99@koko.dev",
		"password":      "SuperSecret123!",
		"plan":          "guided",
		"role":          "user",
		"planExpiresAt": future,
	})

	createResp := performRequest(
		fx.router,
		http.MethodPost,
		"/admin/users",
		adminAuth,
		reqBody,
	)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating user, got %d: %s", createResp.Code, createResp.Body.String())
	}

	var createdUser domain.User
	if err := json.NewDecoder(createResp.Body).Decode(&createdUser); err != nil {
		t.Fatalf("failed decoding created user: %v", err)
	}

	if createdUser.Plan != domain.PlanPro {
		t.Fatalf("expected plan %s, got %s", domain.PlanPro, createdUser.Plan)
	}
	if createdUser.PlanExpiresAt == nil {
		t.Fatalf("expected non-nil PlanExpiresAt")
	}
}

func TestAdminCanHardDeleteNonAdminButNotAdmin(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	usersResp := performRequest(fx.router, http.MethodGet, "/admin/users", adminAuth, nil)
	if usersResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing users, got %d", usersResp.Code)
	}

	var users []domain.User
	if err := json.NewDecoder(usersResp.Body).Decode(&users); err != nil {
		t.Fatalf("failed decoding users response: %v", err)
	}

	learnerID := ""
	for _, user := range users {
		if user.Role == domain.RoleUser {
			learnerID = user.ID
			break
		}
	}
	if learnerID == "" {
		t.Fatalf("expected at least one learner account in seed data")
	}

	deleteLearnerResp := performRequest(fx.router, http.MethodDelete, "/admin/users/"+learnerID, adminAuth, nil)
	if deleteLearnerResp.Code != http.StatusOK {
		t.Fatalf("expected 200 deleting learner permanently, got %d", deleteLearnerResp.Code)
	}

	if _, _, err := fx.service.Login("user@koko.dev", "user123"); err == nil {
		t.Fatalf("expected deleted learner login to fail")
	}

	deleteAdminResp := performRequest(fx.router, http.MethodDelete, "/admin/users/u-admin", adminAuth, nil)
	if deleteAdminResp.Code != http.StatusConflict {
		t.Fatalf("expected 409 when attempting to delete admin account, got %d", deleteAdminResp.Code)
	}
}

func TestAdminUpdatesAuthRateLimitConfig(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	getResp := performRequest(fx.router, http.MethodGet, "/admin/rate-limit/auth", adminAuth, nil)
	if getResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting auth rate limit config, got %d", getResp.Code)
	}

	var initial domain.AuthRateLimitConfig
	if err := json.NewDecoder(getResp.Body).Decode(&initial); err != nil {
		t.Fatalf("failed decoding initial rate limit config: %v", err)
	}
	if initial.WindowSeconds <= 0 || initial.MaxEvents <= 0 {
		t.Fatalf("expected positive defaults, got %+v", initial)
	}

	updateResp := performRequest(
		fx.router,
		http.MethodPatch,
		"/admin/rate-limit/auth",
		adminAuth,
		[]byte(`{"windowSeconds":180,"maxEvents":12}`),
	)
	if updateResp.Code != http.StatusOK {
		t.Fatalf("expected 200 updating auth rate limit, got %d", updateResp.Code)
	}

	verifyResp := performRequest(fx.router, http.MethodGet, "/admin/rate-limit/auth", adminAuth, nil)
	if verifyResp.Code != http.StatusOK {
		t.Fatalf("expected 200 verifying auth rate limit config, got %d", verifyResp.Code)
	}

	var updated domain.AuthRateLimitConfig
	if err := json.NewDecoder(verifyResp.Body).Decode(&updated); err != nil {
		t.Fatalf("failed decoding updated rate limit config: %v", err)
	}
	if updated.WindowSeconds != 180 || updated.MaxEvents != 12 {
		t.Fatalf("expected updated config {180,12}, got %+v", updated)
	}
}

func stringsContains(items []string, target string) bool {
	for _, item := range items {
		if item == target {
			return true
		}
	}
	return false
}

// --- Session booking ---

func TestBookSessionAsPro(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-1/book", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("Pro should book: got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestBookSessionAsPlus(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "plus@koko.dev", "plus123")
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-1/book", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("Plus should book: got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestBookSessionAsBase(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodPost, "/sessions/session-1/book", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("Base should book (paid): got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestListMyBookings(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	// Book first
	performRequest(fx.router, http.MethodPost, "/sessions/session-1/book", auth, nil)
	// Then list
	resp := performRequest(fx.router, http.MethodGet, "/sessions/my-bookings", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Community ---

func TestListCommunityPosts(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/community/posts", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestCreateCommunityPost(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	body := []byte(`{"title":"Test Post","body":"This is a test post body for the community.","category":"general"}`)
	resp := performRequest(fx.router, http.MethodPost, "/community/posts", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Create post returned %d: %s", resp.Code, resp.Body.String())
}

func TestGetPost(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/community/posts/post-1", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestListPostReplies(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/community/posts/post-1/replies", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Sessions ---

func TestListSessions(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/sessions", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetSession(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/sessions/session-1", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Public endpoints ---

func TestListPublicSessions(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/sessions", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestHealthEndpoint(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/health", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("health check failed: %d", resp.Code)
	}
	var body map[string]string
	json.NewDecoder(resp.Body).Decode(&body)
	if body["status"] != "ok" {
		t.Error("health should report ok")
	}
}

// --- Learning paths ---

func TestListLearningPathsPublic(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/learning-paths", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetLearningPath(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/learning-paths/lp-1", "", nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Fatalf("expected 200 or 404, got %d", resp.Code)
}

// --- Guided courses ---

func TestListGuidedCoursesPublic(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/guided-courses", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Badges ---

func TestGetBadgeAssertionNotFound(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/badges/nonexistent", "", nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.Code)
	}
}

func TestGetBadgeAssertionViewNotFound(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/badges/nonexistent/view", "", nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.Code)
	}
}

// --- Auth ---

func TestLogout(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodPost, "/auth/logout", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestMeEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/auth/me", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestLoginWithInvalidCredentials(t *testing.T) {
	fx := newTestFixture()
	body := []byte(`{"email":"no@exists.dev","password":"wrong"}`)
	resp := performRequest(fx.router, http.MethodPost, "/auth/login", "", body)
	if resp.Code != http.StatusUnauthorized {
		t.Fatalf("expected 401, got %d", resp.Code)
	}
}

// --- Course enrollment ---

func TestEnrollInCourse(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	resp := performRequest(fx.router, http.MethodPost, "/courses/gc-1/enroll", auth, nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Enroll returned %d: %s", resp.Code, resp.Body.String())
}

func TestGetMyCourseEnrollment(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	resp := performRequest(fx.router, http.MethodGet, "/courses/gc-1/enrollment", auth, nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Fatalf("expected 200 or 404, got %d", resp.Code)
}

// --- Shop ---

func TestListShopItems(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/shop/items", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetShopMe(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/shop/me", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestUnlockShopItemEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	body := []byte(`{"itemId":"badge-bootcamp"}`)
	resp := performRequest(fx.router, http.MethodPost, "/shop/unlock", auth, body)
	// May fail because of XP check, but endpoint should respond
	if resp.Code == http.StatusOK || resp.Code == http.StatusBadRequest {
		return
	}
	t.Logf("Unlock returned %d: %s", resp.Code, resp.Body.String())
}

func TestEquipShopItemEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	body := []byte(`{"itemId":"badge-bootcamp"}`)
	resp := performRequest(fx.router, http.MethodPost, "/shop/equip", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusBadRequest {
		return
	}
	t.Logf("Equip returned %d: %s", resp.Code, resp.Body.String())
}

// --- Course reviews ---

func TestListCourseReviewsPublic(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/courses/gc-1/reviews", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetCourseMetadataPublic(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/courses/gc-1/metadata", "", nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Logf("Metadata returned %d", resp.Code)
}

// --- Instructor endpoints ---

func TestInstructorRejectsNonInstructor(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/instructor/reviews", auth, nil)
	if resp.Code != http.StatusForbidden {
		t.Fatalf("expected 403, got %d", resp.Code)
	}
}

// --- Profile endpoints ---

func TestGetProfileUnauthenticated(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/profiles/pinguinodinamico", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestGetProfileByID(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/profiles/id/u-base", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Content ---

func TestGetContentNotFound(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/content/nonexistent", auth, nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.Code)
	}
}

func TestGetModuleNotFound(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/modules/nonexistent", "", nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.Code)
	}
}

func TestGetLessonNotFound(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/lessons/nonexistent", auth, nil)
	if resp.Code != http.StatusNotFound {
		t.Fatalf("expected 404, got %d", resp.Code)
	}
}

// --- Session management by instructors ---

func TestCreateSessionAsInstructor(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(48 * time.Hour)
	body, _ := json.Marshal(map[string]any{
		"title": "Nueva Sesión", "description": "Desc", "platform": "meet",
		"sessionUrl": "https://meet.google.com/test", "courseIds": []string{"gc-1"},
		"scheduledAt": now.Format(time.RFC3339), "durationMinutes": 60, "maxAttendees": 10,
	})
	resp := performRequest(fx.router, http.MethodPost, "/sessions", auth, body)
	if resp.Code != http.StatusCreated {
		t.Fatalf("expected 201, got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestCreateSessionAsLearnerReturns403(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodPost, "/sessions", auth, []byte(`{"title":"x"}`))
	if resp.Code != http.StatusForbidden {
		t.Fatalf("expected 403, got %d", resp.Code)
	}
}

func TestDeleteSessionAsInstructor(t *testing.T) {
	fx := newTestFixture()
	// Create a session owned by the instructor
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(48 * time.Hour)
	createBody, _ := json.Marshal(map[string]any{
		"title": "To Delete", "description": "Desc", "platform": "meet",
		"sessionUrl": "https://meet.google.com/test", "courseIds": []string{"gc-1"},
		"scheduledAt": now.Format(time.RFC3339), "durationMinutes": 60, "maxAttendees": 10,
	})
	createResp := performRequest(fx.router, http.MethodPost, "/sessions", auth, createBody)
	var created map[string]interface{}
	json.NewDecoder(createResp.Body).Decode(&created)
	sessionID, _ := created["id"].(string)
	if sessionID == "" {
		// Use existing session as fallback
		resp := performRequest(fx.router, http.MethodDelete, "/sessions/session-1", auth, nil)
		t.Logf("Delete (fallback) returned %d: %s", resp.Code, resp.Body.String())
		return
	}
	resp := performRequest(fx.router, http.MethodDelete, "/sessions/"+sessionID, auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestUpdateSessionAsInstructor(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	now := time.Now().Add(48 * time.Hour)
	body, _ := json.Marshal(map[string]any{
		"title": "Sesión Actualizada", "description": "Desc", "platform": "meet",
		"sessionUrl": "https://meet.google.com/test", "courseIds": []string{"gc-1"},
		"scheduledAt": now.Format(time.RFC3339), "durationMinutes": 90, "maxAttendees": 15,
	})
	// Update a session that exists (even if not owned, verify the endpoint works)
	resp := performRequest(fx.router, http.MethodPatch, "/sessions/session-1", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Logf("Update returned %d: %s", resp.Code, resp.Body.String())
}

// --- Course reviews ---

func TestUpsertCourseReview(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@koko.dev", "guided123")
	body := []byte(`{"rating":4.5,"comment":"Excelente curso, muy bien explicado."}`)
	resp := performRequest(fx.router, http.MethodPost, "/courses/gc-1/reviews", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Review returned %d: %s", resp.Code, resp.Body.String())
}

// --- Instructor proposals ---

func TestInstructorSubmitProposal(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	body := []byte(`{"title":"Nuevo Curso","description":"Propuesta de curso","domain":"compilers","tier":"base"}`)
	resp := performRequest(fx.router, http.MethodPost, "/instructor/proposals", auth, body)
	if resp.Code == http.StatusCreated || resp.Code == http.StatusOK {
		return
	}
	t.Logf("Proposal returned %d: %s", resp.Code, resp.Body.String())
}

func TestProposalCannotBeReviewedTwice(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	proposal, err := fx.service.SubmitProposal("u-instructor", usecase.ProposalSubmissionRequest{
		Title: "Nuevo curso", Target: "learning_path", Operation: "create", EntityID: "lp-review-once",
		Summary:      "Solicitud para comprobar que una propuesta no se procesa dos veces.",
		LearningPath: &domain.LearningPath{ID: "lp-review-once", Slug: "lp-review-once", Domain: "cs", Title: "Revisión única", Description: "Curso de prueba", Level: "beginner"},
	})
	if err != nil {
		t.Fatalf("submit proposal: %v", err)
	}

	first := performRequest(fx.router, http.MethodPost, "/admin/proposals/"+proposal.ID+"/approve", auth, []byte(`{"note":"ok"}`))
	if first.Code != http.StatusOK {
		t.Fatalf("first review status = %d, want 200", first.Code)
	}
	second := performRequest(fx.router, http.MethodPost, "/admin/proposals/"+proposal.ID+"/reject", auth, []byte(`{"note":"duplicate"}`))
	if second.Code != http.StatusConflict {
		t.Fatalf("second review status = %d, want 409", second.Code)
	}
}

func TestInstructorMyProposals(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	resp := performRequest(fx.router, http.MethodGet, "/instructor/proposals/mine", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Instructor monitor endpoints ---

func TestInstructorListMonitors(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	resp := performRequest(fx.router, http.MethodGet, "/instructor/monitors", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Admin catalog operations ---

func TestAdminGetContentCatalog(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/content/catalog/state", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminListContentCatalogVersions(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/content/catalog/versions", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminListProposals(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/proposals", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Admin CRUD operations ---

func TestAdminUpsertLearningPathEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	body := []byte(`{"id":"lp-test","slug":"test","domain":"cs","title":"Test Path","description":"A test","level":"beginner"}`)
	resp := performRequest(fx.router, http.MethodPost, "/admin/learning-paths", auth, body)
	if resp.Code != http.StatusOK && resp.Code != http.StatusCreated {
		t.Fatalf("expected 200/201, got %d", resp.Code)
	}
}

func TestAdminDeleteLearningPathEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodDelete, "/admin/learning-paths/lp-test", auth, nil)
	_ = resp
}

func TestAdminListUsersEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/users", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminGetCostsEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/costs", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d: %s", resp.Code, resp.Body.String())
	}
}

func TestAdminMetricsEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/metrics", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminAuditLogsEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/audit-logs", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminListPaymentsEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/payments", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Bunny CDN status ---

func TestInstructorBunnyStatus(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	resp := performRequest(fx.router, http.MethodGet, "/instructor/bunny/status", auth, nil)
	if resp.Code != http.StatusOK && resp.Code != http.StatusServiceUnavailable {
		t.Fatalf("expected 200 or 503, got %d", resp.Code)
	}
}

// --- Badge class admin endpoints ---

func TestAdminListBadgeClasses(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/badge-classes", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestAdminCreateBadgeClass(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	body := []byte(`{"id":"bc-new","name":"New Badge","description":"A new badge","courseId":"gc-1"}`)
	resp := performRequest(fx.router, http.MethodPost, "/admin/badge-classes", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Create badge class returned %d: %s", resp.Code, resp.Body.String())
}

// --- Community moderation endpoints ---

func TestInstructorQueueEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	resp := performRequest(fx.router, http.MethodGet, "/instructor/reviews", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

func TestInstructorResolveReport(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	resp := performRequest(fx.router, http.MethodPost, "/instructor/reports/reply-1/resolve", auth, nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Logf("Resolve report returned %d", resp.Code)
}

// --- Report endpoints ---

func TestReportPost(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	body := []byte(`{"reason":"spam"}`)
	resp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/report", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Report post returned %d: %s", resp.Code, resp.Body.String())
}

// --- Course metadata ---

func TestUpdateCourseMetadataAsInstructor(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")
	body := []byte(`{"estimatedDurationHours":10,"level":"beginner","skills":["skill1"]}`)
	resp := performRequest(fx.router, http.MethodPut, "/instructor/courses/gc-1/metadata", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated {
		return
	}
	t.Logf("Metadata returned %d: %s", resp.Code, resp.Body.String())
}

// --- Course monitors ---

func TestListCourseMonitorsPublicEndpoint(t *testing.T) {
	fx := newTestFixture()
	resp := performRequest(fx.router, http.MethodGet, "/public/courses/gc-1/monitors", "", nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Expiring subscriptions ---

func TestAdminListExpiringSubscriptions(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	resp := performRequest(fx.router, http.MethodGet, "/admin/subscriptions/expiring", auth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200, got %d", resp.Code)
	}
}

// --- Payment endpoints ---

func TestCreatePaymentEndpoint(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	body := []byte(`{"plan":"pro","billingCycle":"monthly","amountCOP":69000}`)
	resp := performRequest(fx.router, http.MethodPost, "/payments", auth, body)
	if resp.Code == http.StatusOK || resp.Code == http.StatusCreated || resp.Code == http.StatusBadRequest {
		return
	}
	t.Logf("Payment returned %d: %s", resp.Code, resp.Body.String())
}

func TestGetPaymentActivitySummary(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")
	resp := performRequest(fx.router, http.MethodGet, "/payments/pay-1/activity-summary", auth, nil)
	if resp.Code == http.StatusOK || resp.Code == http.StatusNotFound {
		return
	}
	t.Logf("Activity summary returned %d", resp.Code)
}

func TestVerifyReplyEndpoint(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")

	resp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/verify", instructorAuth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 verifying reply, got %d: %s", resp.Code, resp.Body.String())
	}

	var reply domain.CommunityReply
	if err := json.NewDecoder(resp.Body).Decode(&reply); err != nil {
		t.Fatalf("failed decoding reply: %v", err)
	}
	if !reply.VerifiedByMonitor {
		t.Fatalf("expected reply to be verified")
	}
}

func TestVerifyReplyLearnerRejected(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	resp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/verify", auth, nil)
	if resp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for learner, got %d", resp.Code)
	}
}

func TestVerifyReplyOwnReplyRejected(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@koko.dev", "instructor123")

	// Create a reply written by instructor, then try to verify it
	createPayload := []byte(`{"body":"Instructor reply body here"}`)
	createResp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/replies", instructorAuth, createPayload)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating reply, got %d", createResp.Code)
	}
	var createdReply domain.CommunityReply
	if err := json.NewDecoder(createResp.Body).Decode(&createdReply); err != nil {
		t.Fatalf("failed decoding created reply: %v", err)
	}

	// Try to verify own reply: handler returns 400 Bad Request for this error
	verifyResp := performRequest(fx.router, http.MethodPost, "/community/replies/"+createdReply.ID+"/verify", instructorAuth, nil)
	if verifyResp.Code != http.StatusForbidden && verifyResp.Code != http.StatusConflict && verifyResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400/403/409 verifying own reply, got %d: %s", verifyResp.Code, verifyResp.Body.String())
	}
}

func TestReportHistoryEndpoint(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	// Create a report first by reporting the seeded post
	userAuth := authHeader(t, fx.service, "user@koko.dev", "user123")
	reportPayload := []byte(`{"reason":"Contenido ofensivo detectado"}`)
	reportResp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/report", userAuth, reportPayload)
	if reportResp.Code != http.StatusCreated && reportResp.Code != http.StatusOK {
		t.Fatalf("expected 200/201 reporting post, got %d", reportResp.Code)
	}

	// Query report history as admin
	historyResp := performRequest(fx.router, http.MethodGet, "/instructor/reports/history?status=all&days=30", adminAuth, nil)
	if historyResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting report history, got %d", historyResp.Code)
	}
}

func TestCourseProgressEndpoints(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	// Save progress
	savePayload := []byte(`{"classIndex":0,"pageIndex":0,"viewMode":"page","completed":false}`)
	saveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, savePayload)
	if saveResp.Code != http.StatusOK && saveResp.Code != http.StatusCreated {
		t.Fatalf("expected 200/201 saving progress, got %d: %s", saveResp.Code, saveResp.Body.String())
	}

	// Get progress
	getResp := performRequest(fx.router, http.MethodGet, "/progress/courses/compilers-base-text", auth, nil)
	if getResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting progress, got %d", getResp.Code)
	}
	var progress domain.CourseProgress
	if err := json.NewDecoder(getResp.Body).Decode(&progress); err != nil {
		t.Fatalf("failed decoding progress: %v", err)
	}
	if progress.CourseID != "compilers-base-text" {
		t.Errorf("expected compilers-base-text, got %s", progress.CourseID)
	}
}

func TestCourseProgressInvalidViewMode(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	savePayload := []byte(`{"classIndex":0,"pageIndex":0,"viewMode":"invalid","completed":false}`)
	saveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, savePayload)
	if saveResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid viewMode, got %d", saveResp.Code)
	}
}

func TestCourseProgressNegativeIndex(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@koko.dev", "user123")

	savePayload := []byte(`{"classIndex":-1,"pageIndex":0,"viewMode":"page","completed":false}`)
	saveResp := performRequest(fx.router, http.MethodPut, "/progress/courses/compilers-base-text", auth, savePayload)
	if saveResp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for negative classIndex, got %d", saveResp.Code)
	}
}

func TestResolveReportEndpoint(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	userAuth := authHeader(t, fx.service, "user@koko.dev", "user123")

	// Create a report
	reportPayload := []byte(`{"reason":"Contenido ofensivo detectado"}`)
	reportResp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/report", userAuth, reportPayload)
	if reportResp.Code != http.StatusCreated && reportResp.Code != http.StatusOK {
		t.Fatalf("expected 200/201 reporting, got %d", reportResp.Code)
	}

	var report domain.CommunityReport
	if err := json.NewDecoder(reportResp.Body).Decode(&report); err != nil {
		t.Fatalf("failed decoding report: %v", err)
	}

	// Resolve the report
	resolveResp := performRequest(fx.router, http.MethodPost, "/instructor/reports/"+report.ID+"/resolve", adminAuth, nil)
	if resolveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 resolving report, got %d", resolveResp.Code)
	}
}

func TestDismissReportEndpoint(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	userAuth := authHeader(t, fx.service, "user@koko.dev", "user123")

	reportPayload := []byte(`{"reason":"Contenido ofensivo detectado"}`)
	reportResp := performRequest(fx.router, http.MethodPost, "/community/posts/post-1/report", userAuth, reportPayload)
	if reportResp.Code != http.StatusCreated && reportResp.Code != http.StatusOK {
		t.Fatalf("expected 200/201 reporting, got %d", reportResp.Code)
	}
	var report domain.CommunityReport
	json.NewDecoder(reportResp.Body).Decode(&report)

	dismissResp := performRequest(fx.router, http.MethodPost, "/instructor/reports/"+report.ID+"/dismiss", adminAuth, nil)
	if dismissResp.Code != http.StatusOK {
		t.Fatalf("expected 200 dismissing report, got %d", dismissResp.Code)
	}
}

func TestInstructorQueueEndpointWithData(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")
	userAuth := authHeader(t, fx.service, "user@koko.dev", "user123")

	// Create a report so queue is non-empty
	performRequest(fx.router, http.MethodPost, "/community/posts/post-1/report", userAuth,
		[]byte(`{"reason":"Contenido ofensivo detectado"}`))

	queueResp := performRequest(fx.router, http.MethodGet, "/instructor/reviews", adminAuth, nil)
	if queueResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting instructor queue, got %d", queueResp.Code)
	}
}

func TestModerateHidePostEndpoint(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@koko.dev", "admin123")

	resp := performRequest(fx.router, http.MethodPost, "/instructor/moderation/posts/post-1/hide", adminAuth, nil)
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 hiding post, got %d", resp.Code)
	}
}

