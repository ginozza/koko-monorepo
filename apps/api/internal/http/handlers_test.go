package http

import (
	"bytes"
	"encoding/json"
	"fmt"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/gorilla/websocket"

	"bajonivel/api/internal/domain"
	"bajonivel/api/internal/repository"
	"bajonivel/api/internal/usecase"
)

type testFixture struct {
	service *usecase.PlatformService
	router  http.Handler
}

type wsEvent struct {
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

func newTestFixture() *testFixture {
	_ = os.Setenv("SEED_ADMIN_EMAIL", "admin@bajonivel.dev")
	_ = os.Setenv("SEED_ADMIN_PASSWORD", "admin123")
	_ = os.Setenv("SEED_INSTRUCTOR_EMAIL", "instructor@bajonivel.dev")
	_ = os.Setenv("SEED_INSTRUCTOR_PASSWORD", "instructor123")
	_ = os.Setenv("SEED_BASE_EMAIL", "user@bajonivel.dev")
	_ = os.Setenv("SEED_BASE_PASSWORD", "user123")
	_ = os.Setenv("SEED_GUIDED_EMAIL", "guided@bajonivel.dev")
	_ = os.Setenv("SEED_GUIDED_PASSWORD", "guided123")
	_ = os.Setenv("SEED_JUAN_EMAIL", "juansimancas007@bajonivel.dev")
	_ = os.Setenv("SEED_JUAN_PASSWORD", "juan123")

	store := repository.NewMemoryStore()
	service := usecase.NewPlatformService(store, "test-secret", "http://executor.invalid", "")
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
	email := "nuevo" + time.Now().UTC().Format("20060102150405.000000000") + "@bajonivel.dev"
	payload := []byte(`{"email":"` + email + `","password":"StrongPass#123","username":"nuevoalumno"}`)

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	updatePayload := []byte(`{"name":"Byte Pirata","username":"bytepirata","email":"bytepirata@bajonivel.dev","university":"Universidad Nacional","bio":"Compilo cosas raras.","links":["https://github.com/bytepirata"],"avatarPreset":5}`)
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
	if updatedUser.Email != "bytepirata@bajonivel.dev" {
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
	if meUser.Email != "bytepirata@bajonivel.dev" {
		t.Fatalf("expected persisted email, got %q", meUser.Email)
	}
	if meUser.University != "Universidad Nacional" {
		t.Fatalf("expected persisted university, got %q", meUser.University)
	}
}

func TestGetPublicProfileByUsername(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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

func TestVerifyReplyAwardsXPManually(t *testing.T) {
	fx := newTestFixture()
	mentorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	guidedAuth := authHeader(t, fx.service, "guided@bajonivel.dev", "guided123")

	beforeResp := performRequest(fx.router, http.MethodGet, "/progress/me", guidedAuth, nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress before verify, got %d", beforeResp.Code)
	}
	var before struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(beforeResp.Body).Decode(&before); err != nil {
		t.Fatalf("failed decoding before progress payload: %v", err)
	}

	verifyResp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/verify", mentorAuth, nil)
	if verifyResp.Code != http.StatusOK {
		t.Fatalf("expected 200 verifying reply, got %d", verifyResp.Code)
	}

	var verifiedReply domain.CommunityReply
	if err := json.NewDecoder(verifyResp.Body).Decode(&verifiedReply); err != nil {
		t.Fatalf("failed decoding verified reply payload: %v", err)
	}
	if !verifiedReply.VerifiedByMonitor {
		t.Fatalf("expected reply to be marked as verified")
	}
	if verifiedReply.VerifiedBy != "u-instructor" {
		t.Fatalf("expected verified by u-instructor, got %q", verifiedReply.VerifiedBy)
	}

	afterResp := performRequest(fx.router, http.MethodGet, "/progress/me", guidedAuth, nil)
	if afterResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after verify, got %d", afterResp.Code)
	}
	var after struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterResp.Body).Decode(&after); err != nil {
		t.Fatalf("failed decoding after progress payload: %v", err)
	}
	if after.GlobalXP != before.GlobalXP+10 {
		t.Fatalf("expected +10 xp after manual verification, before=%d after=%d", before.GlobalXP, after.GlobalXP)
	}

	secondVerifyResp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/verify", mentorAuth, nil)
	if secondVerifyResp.Code != http.StatusConflict {
		t.Fatalf("expected 409 verifying already verified reply, got %d", secondVerifyResp.Code)
	}

	afterSecondResp := performRequest(fx.router, http.MethodGet, "/progress/me", guidedAuth, nil)
	if afterSecondResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after second verify attempt, got %d", afterSecondResp.Code)
	}
	var afterSecond struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterSecondResp.Body).Decode(&afterSecond); err != nil {
		t.Fatalf("failed decoding second progress payload: %v", err)
	}
	if afterSecond.GlobalXP != after.GlobalXP {
		t.Fatalf("expected no extra xp on repeated verify, first=%d second=%d", after.GlobalXP, afterSecond.GlobalXP)
	}
}

func TestVerifyReplyRequiresModeratorRole(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	resp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-1/verify", auth, nil)
	if resp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 verifying reply with learner role, got %d", resp.Code)
	}
}

func TestVerifyReplyRejectsOwnReply(t *testing.T) {
	fx := newTestFixture()
	mentorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")

	resp := performRequest(fx.router, http.MethodPost, "/community/replies/reply-2/verify", mentorAuth, nil)
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 verifying own reply, got %d", resp.Code)
	}
}

func TestInstructorReplyDoesNotAutoAwardVerifiedXP(t *testing.T) {
	fx := newTestFixture()
	mentorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	guidedAuth := authHeader(t, fx.service, "guided@bajonivel.dev", "guided123")

	beforeResp := performRequest(fx.router, http.MethodGet, "/progress/me", guidedAuth, nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress before monitor reply, got %d", beforeResp.Code)
	}
	var before struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(beforeResp.Body).Decode(&before); err != nil {
		t.Fatalf("failed decoding before progress: %v", err)
	}

	createReplyResp := performRequest(
		fx.router,
		http.MethodPost,
		"/community/posts/post-2/replies",
		mentorAuth,
		[]byte(`{"body":"Revisa el caso de semaforos y vuelve a correr los tests."}`),
	)
	if createReplyResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating instructor reply, got %d", createReplyResp.Code)
	}

	afterResp := performRequest(fx.router, http.MethodGet, "/progress/me", guidedAuth, nil)
	if afterResp.Code != http.StatusOK {
		t.Fatalf("expected 200 loading progress after monitor reply, got %d", afterResp.Code)
	}
	var after struct {
		GlobalXP int `json:"globalXp"`
	}
	if err := json.NewDecoder(afterResp.Body).Decode(&after); err != nil {
		t.Fatalf("failed decoding after progress: %v", err)
	}
	if after.GlobalXP != before.GlobalXP {
		t.Fatalf("expected no automatic verified xp from monitor reply, before=%d after=%d", before.GlobalXP, after.GlobalXP)
	}
}

func TestAdminCatalogPublishRollbackLifecycle(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"username":"pinguinodinamico"}`))
	if resp.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate username, got %d", resp.Code)
	}
}

func TestUpdateProfileRejectsDuplicateEmail(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"email":"guided@bajonivel.dev"}`))
	if resp.Code != http.StatusConflict {
		t.Fatalf("expected 409 for duplicate email, got %d", resp.Code)
	}
}

func TestUpdateProfileRejectsInvalidLink(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/profile", auth, []byte(`{"username":"bytepirata","links":["nota-local"]}`))
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for invalid profile link, got %d", resp.Code)
	}
}

func TestUpdateMembershipToBase(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "guided@bajonivel.dev", "guided123")

	resp := performRequest(fx.router, http.MethodPatch, "/auth/membership", auth, []byte(`{"plan":"base"}`))
	if resp.Code != http.StatusOK {
		t.Fatalf("expected 200 updating membership, got %d", resp.Code)
	}

	var updated domain.User
	if err := json.NewDecoder(resp.Body).Decode(&updated); err != nil {
		t.Fatalf("failed decoding membership response: %v", err)
	}
	if updated.Plan != domain.PlanBase {
		t.Fatalf("expected downgraded plan base, got %q", updated.Plan)
	}
}

func TestRankingsAndShopFlow(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "juansimancas007@bajonivel.dev", "juan123")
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

func TestInstructorGetsMonitorBadge(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")

	shopResp := performRequest(fx.router, http.MethodGet, "/shop/me", auth, nil)
	if shopResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting shop state, got %d", shopResp.Code)
	}

	var shopState struct {
		Items    []domain.ShopItem `json:"items"`
		Unlocked []string          `json:"unlockedItems"`
		Equipped struct {
			Frame  string   `json:"frame"`
			Badge  string   `json:"badge"`
			Badges []string `json:"badges"`
		} `json:"equipped"`
	}
	if err := json.NewDecoder(shopResp.Body).Decode(&shopState); err != nil {
		t.Fatalf("failed decoding instructor shop state: %v", err)
	}
	if shopState.Equipped.Frame != "" {
		t.Fatalf("expected no forced monitor frame, got %q", shopState.Equipped.Frame)
	}
	if !stringsContains(shopState.Unlocked, "badge-mentor-sigil") {
		t.Fatalf("expected monitor badge to be unlocked, got %+v", shopState.Unlocked)
	}
	if !stringsContains(shopState.Equipped.Badges, "badge-mentor-sigil") {
		t.Fatalf("expected monitor badge equipped, got %+v", shopState.Equipped.Badges)
	}

	clearResp := performRequest(fx.router, http.MethodPost, "/shop/equip", auth, []byte(`{"itemId":"none-frame"}`))
	if clearResp.Code != http.StatusOK {
		t.Fatalf("expected 200 clearing frame, got %d", clearResp.Code)
	}
}

func TestInstructorEndpointsRejectLearnerRole(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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

func TestMonitorLoginRoleEnforcement(t *testing.T) {
	fx := newTestFixture()

	learnerPayload := []byte(`{"email":"user@bajonivel.dev","password":"user123"}`)
	learnerResp := performRequest(fx.router, http.MethodPost, "/auth/monitor/login", "", learnerPayload)
	if learnerResp.Code != http.StatusForbidden {
		t.Fatalf("expected 403 for learner monitor login, got %d", learnerResp.Code)
	}

	monitorPayload := []byte(`{"email":"instructor@bajonivel.dev","password":"instructor123"}`)
	monitorResp := performRequest(fx.router, http.MethodPost, "/auth/monitor/login", "", monitorPayload)
	if monitorResp.Code != http.StatusOK {
		t.Fatalf("expected 200 for instructor monitor login, got %d", monitorResp.Code)
	}

	logs := fx.service.ListAuditLogs()
	foundDeniedRole := false
	foundSuccess := false
	for _, item := range logs {
		if item.Action != "monitor_login_attempt" {
			continue
		}
		if item.EntityID == "denied_role" {
			foundDeniedRole = true
		}
		if item.EntityID == "success" {
			foundSuccess = true
		}
	}

	if !foundDeniedRole {
		t.Fatalf("expected denied_role monitor login audit")
	}
	if !foundSuccess {
		t.Fatalf("expected success monitor login audit")
	}
}

func TestCourseProgressAndActivityFeed(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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

func TestLiveWebSocketMediaState(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	server := httptest.NewServer(fx.router)
	defer server.Close()

	wsURL := toWebSocketURL(server.URL + "/live/rooms/so-live-mentoria/ws")
	headers := http.Header{}
	headers.Set("Authorization", auth)
	headers.Set("Origin", "http://localhost:3000")

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, headers)
	if err != nil {
		t.Fatalf("failed connecting websocket: %v", err)
	}
	defer conn.Close()

	snapshotEvent, err := waitEventByType(conn, "snapshot", 4*time.Second)
	if err != nil {
		t.Fatalf("failed waiting for snapshot event: %v", err)
	}

	var snapshot usecase.LiveRoomSnapshot
	if err := json.Unmarshal(snapshotEvent.Payload, &snapshot); err != nil {
		t.Fatalf("failed decoding snapshot payload: %v", err)
	}
	if len(snapshot.Participants) == 0 {
		t.Fatalf("expected participants in snapshot")
	}

	message := map[string]interface{}{
		"type":    "media_state",
		"micOn":   false,
		"camOn":   true,
		"shareOn": true,
	}
	if err := conn.WriteJSON(message); err != nil {
		t.Fatalf("failed sending media_state event: %v", err)
	}

	if err := waitParticipantState(conn, "u-base", false, false, false, 4*time.Second); err != nil {
		t.Fatalf("expected participants_updated event with media state, got error: %v", err)
	}
}

func TestLiveWebSocketVoiceRequest(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	server := httptest.NewServer(fx.router)
	defer server.Close()

	wsURL := toWebSocketURL(server.URL + "/live/rooms/so-live-mentoria/ws")
	headers := http.Header{}
	headers.Set("Authorization", auth)
	headers.Set("Origin", "http://localhost:3000")

	conn, _, err := websocket.DefaultDialer.Dial(wsURL, headers)
	if err != nil {
		t.Fatalf("failed connecting websocket: %v", err)
	}
	defer conn.Close()

	if _, err := waitEventByType(conn, "snapshot", 4*time.Second); err != nil {
		t.Fatalf("failed waiting for snapshot event: %v", err)
	}

	if err := conn.WriteJSON(map[string]interface{}{
		"type":           "voice_request",
		"voiceRequested": true,
	}); err != nil {
		t.Fatalf("failed sending voice_request event: %v", err)
	}

	if err := waitParticipantVoiceRequest(conn, "u-base", true, 4*time.Second); err != nil {
		t.Fatalf("expected participants_updated event with voice request true, got error: %v", err)
	}
}

func TestReportClientErrorTelemetry(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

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
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	resp := performRequest(fx.router, http.MethodPost, "/telemetry/client-errors", auth, []byte(`{"route":"/live/monitorias","source":"react_error_boundary"}`))
	if resp.Code != http.StatusBadRequest {
		t.Fatalf("expected 400 for missing message, got %d", resp.Code)
	}
}

func TestListActiveLiveRooms(t *testing.T) {
	fx := newTestFixture()
	auth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	snapshotResp := performRequest(fx.router, http.MethodGet, "/live/rooms/so-live-mentoria/snapshot", auth, nil)
	if snapshotResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting live snapshot, got %d", snapshotResp.Code)
	}

	roomsResp := performRequest(fx.router, http.MethodGet, "/live/rooms", auth, nil)
	if roomsResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing active live rooms, got %d", roomsResp.Code)
	}

	var rooms []domain.LiveRoomCatalogEntry
	if err := json.NewDecoder(roomsResp.Body).Decode(&rooms); err != nil {
		t.Fatalf("failed decoding active live rooms response: %v", err)
	}

	if len(rooms) == 0 {
		t.Fatalf("expected active live room entries")
	}

	if rooms[0].RoomID != "so-live-mentoria" {
		t.Fatalf("expected so-live-mentoria room, got %q", rooms[0].RoomID)
	}

	if rooms[0].ParticipantCount <= 0 {
		t.Fatalf("expected participant count > 0, got %d", rooms[0].ParticipantCount)
	}
}

func TestEndLiveRoomRemovesItFromActiveRooms(t *testing.T) {
	fx := newTestFixture()
	userAuth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

	openResp := performRequest(fx.router, http.MethodGet, "/live/rooms/so-live-mentoria/snapshot", userAuth, nil)
	if openResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting live snapshot, got %d", openResp.Code)
	}

	closeResp := performRequest(fx.router, http.MethodPost, "/live/rooms/so-live-mentoria/end", adminAuth, nil)
	if closeResp.Code != http.StatusOK {
		t.Fatalf("expected 200 closing live room, got %d", closeResp.Code)
	}

	roomsResp := performRequest(fx.router, http.MethodGet, "/live/rooms", userAuth, nil)
	if roomsResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing active live rooms, got %d", roomsResp.Code)
	}

	var rooms []domain.LiveRoomCatalogEntry
	if err := json.NewDecoder(roomsResp.Body).Decode(&rooms); err != nil {
		t.Fatalf("failed decoding live rooms after close: %v", err)
	}

	for _, room := range rooms {
		if room.RoomID == "so-live-mentoria" {
			t.Fatalf("expected live room to be removed after close")
		}
	}
}

func TestLiveRoomRecordingLifecycle(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	userAuth := authHeader(t, fx.service, "user@bajonivel.dev", "user123")

	snapshotResp := performRequest(fx.router, http.MethodGet, "/live/rooms/so-live-mentoria/snapshot", userAuth, nil)
	if snapshotResp.Code != http.StatusOK {
		t.Fatalf("expected 200 getting live snapshot, got %d", snapshotResp.Code)
	}

	startResp := performRequest(fx.router, http.MethodPost, "/live/rooms/so-live-mentoria/recordings/start", instructorAuth, nil)
	if startResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 starting recording, got %d", startResp.Code)
	}

	var started domain.LiveRoomRecording
	if err := json.NewDecoder(startResp.Body).Decode(&started); err != nil {
		t.Fatalf("failed decoding start recording response: %v", err)
	}
	if started.Status != domain.LiveRoomRecordingStatusRecording {
		t.Fatalf("expected recording status recording, got %q", started.Status)
	}

	finishPayload := []byte(`{"playbackUrl":"https://videos.bajonivel.dev/live/so-live-mentoria/rec-final.mp4","assetPath":"live/so-live-mentoria/rec-final.mp4"}`)
	finishResp := performRequest(fx.router, http.MethodPost, "/live/rooms/so-live-mentoria/recordings/"+started.ID+"/finish", instructorAuth, finishPayload)
	if finishResp.Code != http.StatusOK {
		t.Fatalf("expected 200 finishing recording, got %d", finishResp.Code)
	}

	var finished domain.LiveRoomRecording
	if err := json.NewDecoder(finishResp.Body).Decode(&finished); err != nil {
		t.Fatalf("failed decoding finish recording response: %v", err)
	}
	if finished.Status != domain.LiveRoomRecordingStatusReady {
		t.Fatalf("expected recording status ready, got %q", finished.Status)
	}
	if finished.PlaybackURL == "" {
		t.Fatalf("expected playback url after finish")
	}

	listResp := performRequest(fx.router, http.MethodGet, "/live/rooms/so-live-mentoria/recordings", userAuth, nil)
	if listResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing recordings, got %d", listResp.Code)
	}

	var recordings []domain.LiveRoomRecording
	if err := json.NewDecoder(listResp.Body).Decode(&recordings); err != nil {
		t.Fatalf("failed decoding recordings list response: %v", err)
	}
	if len(recordings) == 0 {
		t.Fatalf("expected recordings in room list")
	}
	if recordings[0].ID != started.ID {
		t.Fatalf("expected first recording %q, got %q", started.ID, recordings[0].ID)
	}
}

func TestInstructorProposalLifecycleAndAdminApproval(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

	proposalPayload := []byte(`{
		"target":"learning_path",
		"title":"Agregar ruta de compiladores intermedia",
		"summary":"Propuesta para incluir ruta intermedia con practica incremental.",
		"learningPath":{
			"id":"lp-proposal-1",
			"slug":"compiladores-intermedio",
			"domain":"compilers",
			"title":"Compiladores Intermedio",
			"description":"Ruta propuesta por monitoria.",
			"level":"intermediate",
			"moduleIds":["mod-comp-lex"]
		}
	}`)

	createResp := performRequest(fx.router, http.MethodPost, "/instructor/proposals", instructorAuth, proposalPayload)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating proposal, got %d", createResp.Code)
	}

	var created domain.ContentProposal
	if err := json.NewDecoder(createResp.Body).Decode(&created); err != nil {
		t.Fatalf("failed decoding proposal create response: %v", err)
	}
	if created.Status != domain.ProposalStatusPending {
		t.Fatalf("expected proposal pending, got %q", created.Status)
	}

	pendingResp := performRequest(fx.router, http.MethodGet, "/admin/proposals?status=pending", adminAuth, nil)
	if pendingResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing pending proposals, got %d", pendingResp.Code)
	}

	var pending []domain.ContentProposal
	if err := json.NewDecoder(pendingResp.Body).Decode(&pending); err != nil {
		t.Fatalf("failed decoding pending proposals: %v", err)
	}
	if len(pending) == 0 {
		t.Fatalf("expected at least one pending proposal")
	}

	approveResp := performRequest(
		fx.router,
		http.MethodPost,
		"/admin/proposals/"+created.ID+"/approve",
		adminAuth,
		[]byte(`{"note":"Aprobado para publicar en la siguiente iteracion."}`),
	)
	if approveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 approving proposal, got %d", approveResp.Code)
	}

	var approved domain.ContentProposal
	if err := json.NewDecoder(approveResp.Body).Decode(&approved); err != nil {
		t.Fatalf("failed decoding approved proposal: %v", err)
	}
	if approved.Status != domain.ProposalStatusApproved {
		t.Fatalf("expected approved status, got %q", approved.Status)
	}

	learningPathResp := performRequest(fx.router, http.MethodGet, "/learning-paths/lp-proposal-1", "", nil)
	if learningPathResp.Code != http.StatusOK {
		t.Fatalf("expected approved learning path to be available, got %d", learningPathResp.Code)
	}

	mineResp := performRequest(fx.router, http.MethodGet, "/instructor/proposals/mine?status=approved", instructorAuth, nil)
	if mineResp.Code != http.StatusOK {
		t.Fatalf("expected 200 listing instructor proposals, got %d", mineResp.Code)
	}

	var mine []domain.ContentProposal
	if err := json.NewDecoder(mineResp.Body).Decode(&mine); err != nil {
		t.Fatalf("failed decoding instructor proposals: %v", err)
	}
	if len(mine) == 0 || mine[0].Status != domain.ProposalStatusApproved {
		t.Fatalf("expected instructor approved proposal history, got %+v", mine)
	}
}

func TestInstructorRolloutLessonRequestAndAdminApproval(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

	beforeResp := performRequest(fx.router, http.MethodGet, "/lessons/lesson-comp-lex-1", "", nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected seeded lesson before rollout request, got %d", beforeResp.Code)
	}

	var beforeLesson domain.Lesson
	if err := json.NewDecoder(beforeResp.Body).Decode(&beforeLesson); err != nil {
		t.Fatalf("failed decoding lesson before rollout request: %v", err)
	}

	rolloutPayload := []byte(`{
		"operation":"rollout",
		"target":"lesson",
		"entityId":"lesson-comp-lex-1",
		"title":"Rollout leccion lexer v2",
		"summary":"Se actualiza teoria, alcance y monitoria colaborativa.",
		"lesson":{
			"id":"lesson-comp-lex-1",
			"moduleId":"mod-comp-lex",
			"title":"Tokenizacion y expresiones regulares",
			"summary":"Version rollout con checklist de parser y casos extra.",
			"theory":"Version rollout para reforzar decisiones de diseno de scanner.",
			"monitorIds":["u-instructor","u-admin"],
			"contentIds":["content-ex-lexer","content-lab-lexer-rust"]
		}
	}`)

	createResp := performRequest(fx.router, http.MethodPost, "/instructor/proposals", instructorAuth, rolloutPayload)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating rollout request, got %d", createResp.Code)
	}

	var created domain.ContentProposal
	if err := json.NewDecoder(createResp.Body).Decode(&created); err != nil {
		t.Fatalf("failed decoding rollout request create response: %v", err)
	}
	if created.Operation != domain.ProposalOperationRollout {
		t.Fatalf("expected rollout operation, got %q", created.Operation)
	}

	pendingLessonResp := performRequest(fx.router, http.MethodGet, "/lessons/lesson-comp-lex-1", "", nil)
	if pendingLessonResp.Code != http.StatusOK {
		t.Fatalf("expected lesson to remain available before approval, got %d", pendingLessonResp.Code)
	}

	var pendingLesson domain.Lesson
	if err := json.NewDecoder(pendingLessonResp.Body).Decode(&pendingLesson); err != nil {
		t.Fatalf("failed decoding lesson before approval: %v", err)
	}
	if pendingLesson.Summary != beforeLesson.Summary {
		t.Fatalf("expected lesson unchanged before admin approval")
	}

	approveResp := performRequest(
		fx.router,
		http.MethodPost,
		"/admin/proposals/"+created.ID+"/approve",
		adminAuth,
		[]byte(`{"note":"Aprobado para rollout academico con monitoria colaborativa."}`),
	)
	if approveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 approving rollout request, got %d", approveResp.Code)
	}

	afterResp := performRequest(fx.router, http.MethodGet, "/lessons/lesson-comp-lex-1", "", nil)
	if afterResp.Code != http.StatusOK {
		t.Fatalf("expected 200 after approved rollout request, got %d", afterResp.Code)
	}

	var afterLesson domain.Lesson
	if err := json.NewDecoder(afterResp.Body).Decode(&afterLesson); err != nil {
		t.Fatalf("failed decoding lesson after approved rollout request: %v", err)
	}
	if afterLesson.Summary != "Version rollout con checklist de parser y casos extra." {
		t.Fatalf("expected approved lesson rollout summary, got %q", afterLesson.Summary)
	}
	if len(afterLesson.MonitorIDs) != 2 {
		t.Fatalf("expected two associated monitors after rollout, got %+v", afterLesson.MonitorIDs)
	}
	if !stringsContains(afterLesson.MonitorIDs, "u-instructor") || !stringsContains(afterLesson.MonitorIDs, "u-admin") {
		t.Fatalf("expected monitor collaboration ids after rollout, got %+v", afterLesson.MonitorIDs)
	}
}

func TestInstructorDeleteRequestAndAdminApproval(t *testing.T) {
	fx := newTestFixture()
	instructorAuth := authHeader(t, fx.service, "instructor@bajonivel.dev", "instructor123")
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

	// Ensure the seeded learning path exists before submitting the delete request.
	beforeResp := performRequest(fx.router, http.MethodGet, "/learning-paths/lp-compilers", "", nil)
	if beforeResp.Code != http.StatusOK {
		t.Fatalf("expected existing learning path before delete request, got %d", beforeResp.Code)
	}

	deletePayload := []byte(`{
		"operation":"delete",
		"target":"learning_path",
		"entityId":"lp-compilers",
		"title":"Eliminar ruta legacy de compiladores",
		"summary":"Se reemplaza por una nueva ruta versionada y curada por monitoria."
	}`)

	createResp := performRequest(fx.router, http.MethodPost, "/instructor/proposals", instructorAuth, deletePayload)
	if createResp.Code != http.StatusCreated {
		t.Fatalf("expected 201 creating delete request, got %d", createResp.Code)
	}

	var created domain.ContentProposal
	if err := json.NewDecoder(createResp.Body).Decode(&created); err != nil {
		t.Fatalf("failed decoding delete request create response: %v", err)
	}
	if created.Operation != domain.ProposalOperationDelete {
		t.Fatalf("expected delete operation, got %q", created.Operation)
	}
	if created.EntityID != "lp-compilers" {
		t.Fatalf("expected entity id lp-compilers, got %q", created.EntityID)
	}

	approveResp := performRequest(
		fx.router,
		http.MethodPost,
		"/admin/proposals/"+created.ID+"/approve",
		adminAuth,
		[]byte(`{"note":"Aprobado: ruta antigua retirada."}`),
	)
	if approveResp.Code != http.StatusOK {
		t.Fatalf("expected 200 approving delete request, got %d", approveResp.Code)
	}

	afterResp := performRequest(fx.router, http.MethodGet, "/learning-paths/lp-compilers", "", nil)
	if afterResp.Code != http.StatusNotFound {
		t.Fatalf("expected 404 after approved delete request, got %d", afterResp.Code)
	}
}

func TestAdminMonitorManagementAndMetrics(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

	createPayload := []byte(`{
		"name":"Monitor Compiladores",
		"username":"monitor.comp",
		"email":"monitor.comp@bajonivel.dev",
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
		if item.ID == created.ID {
			t.Fatalf("expected monitor %s to be deleted", created.ID)
		}
	}
}

func TestAdminCanDeactivateAndReactivateLearner(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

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

	if _, _, err := fx.service.Login("user@bajonivel.dev", "user123"); err == nil {
		t.Fatalf("expected deactivated learner login to fail")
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

	if _, _, err := fx.service.Login("user@bajonivel.dev", "user123"); err != nil {
		t.Fatalf("expected learner login to work after reactivation, got %v", err)
	}
}

func TestAdminCanHardDeleteNonAdminButNotAdmin(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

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

	if _, _, err := fx.service.Login("user@bajonivel.dev", "user123"); err == nil {
		t.Fatalf("expected deleted learner login to fail")
	}

	deleteAdminResp := performRequest(fx.router, http.MethodDelete, "/admin/users/u-admin", adminAuth, nil)
	if deleteAdminResp.Code != http.StatusConflict {
		t.Fatalf("expected 409 when attempting to delete admin account, got %d", deleteAdminResp.Code)
	}
}

func TestAdminUpdatesAuthRateLimitConfig(t *testing.T) {
	fx := newTestFixture()
	adminAuth := authHeader(t, fx.service, "admin@bajonivel.dev", "admin123")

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

func waitEventByType(conn *websocket.Conn, eventType string, timeout time.Duration) (wsEvent, error) {
	deadline := time.Now().Add(timeout)

	for time.Now().Before(deadline) {
		_ = conn.SetReadDeadline(deadline)

		var event wsEvent
		if err := conn.ReadJSON(&event); err != nil {
			return wsEvent{}, err
		}
		if event.Type == eventType {
			return event, nil
		}
	}

	return wsEvent{}, websocket.ErrReadLimit
}

func waitParticipantState(conn *websocket.Conn, userID string, micOn, camOn, shareOn bool, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)

	for time.Now().Before(deadline) {
		_ = conn.SetReadDeadline(deadline)

		var event wsEvent
		if err := conn.ReadJSON(&event); err != nil {
			return err
		}
		if event.Type != "participants_updated" {
			continue
		}

		var participants []domain.LiveParticipant
		if err := json.Unmarshal(event.Payload, &participants); err != nil {
			return err
		}

		for _, participant := range participants {
			if participant.UserID != userID {
				continue
			}
			if participant.MicOn == micOn && participant.CamOn == camOn && participant.ShareOn == shareOn {
				return nil
			}
		}
	}

	return websocket.ErrReadLimit
}

func waitParticipantVoiceRequest(conn *websocket.Conn, userID string, voiceRequested bool, timeout time.Duration) error {
	deadline := time.Now().Add(timeout)

	for time.Now().Before(deadline) {
		_ = conn.SetReadDeadline(deadline)

		var event wsEvent
		if err := conn.ReadJSON(&event); err != nil {
			return err
		}
		if event.Type != "participants_updated" {
			continue
		}

		var participants []domain.LiveParticipant
		if err := json.Unmarshal(event.Payload, &participants); err != nil {
			return err
		}

		for _, participant := range participants {
			if participant.UserID != userID {
				continue
			}
			if participant.VoiceRequested == voiceRequested {
				return nil
			}
		}
	}

	return websocket.ErrReadLimit
}

func toWebSocketURL(httpURL string) string {
	parsed, err := url.Parse(httpURL)
	if err != nil {
		return ""
	}

	switch parsed.Scheme {
	case "https":
		parsed.Scheme = "wss"
	default:
		parsed.Scheme = "ws"
	}

	return parsed.String()
}

func stringsContains(items []string, target string) bool {
	for _, item := range items {
		if item == target {
			return true
		}
	}
	return false
}
