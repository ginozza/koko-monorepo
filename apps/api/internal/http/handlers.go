package http

import (
	"encoding/json"
	"errors"
	"io"
	"net/http"
	"net/mail"
	"os"
	"strconv"
	"strings"
	"time"
	"unicode"

	"github.com/go-chi/chi/v5"

	"bajonivel/api/internal/domain"
	"bajonivel/api/internal/usecase"
)

type Handler struct {
	service       *usecase.PlatformService
	allowedOrigin string
	liveHub       *liveHub
	liveKitURL    string
	liveKitAPIKey string
	liveKitSecret string
}

func NewHandler(service *usecase.PlatformService, allowedOrigin string, liveKit ...string) *Handler {
	liveKitURL := ""
	liveKitAPIKey := ""
	liveKitSecret := ""
	if len(liveKit) > 0 {
		liveKitURL = strings.TrimSpace(liveKit[0])
	}
	if len(liveKit) > 1 {
		liveKitAPIKey = strings.TrimSpace(liveKit[1])
	}
	if len(liveKit) > 2 {
		liveKitSecret = strings.TrimSpace(liveKit[2])
	}

	return &Handler{
		service:       service,
		allowedOrigin: strings.TrimSpace(allowedOrigin),
		liveHub:       newLiveHub(),
		liveKitURL:    liveKitURL,
		liveKitAPIKey: liveKitAPIKey,
		liveKitSecret: liveKitSecret,
	}
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "bajonivel-api"})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	password := strings.TrimSpace(req.Password)
	if _, err := mail.ParseAddress(email); err != nil || password == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	token, user, err := h.service.Login(email, password)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	setAuthCookie(w, token, shouldUseSecureCookies())

	writeJSON(w, http.StatusOK, map[string]interface{}{"token": token, "user": user, "authMethod": "password"})
}

func (h *Handler) MonitorLogin(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	password := strings.TrimSpace(req.Password)
	if _, err := mail.ParseAddress(email); err != nil || password == "" {
		h.service.RecordMonitorLoginAttempt("anonymous", "denied_credentials", "invalid_email_or_password")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	token, user, err := h.service.Login(email, password)
	if err != nil {
		h.service.RecordMonitorLoginAttempt("anonymous", "denied_credentials", "invalid_credentials")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	if user.Role != domain.RoleInstructor && user.Role != domain.RoleAdmin {
		h.service.RecordMonitorLoginAttempt(user.ID, "denied_role", string(user.Role))
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "insufficient role"})
		return
	}

	h.service.RecordMonitorLoginAttempt(user.ID, "success", string(user.Role))
	setAuthCookie(w, token, shouldUseSecureCookies())
	writeJSON(w, http.StatusOK, map[string]interface{}{"token": token, "user": user, "authMethod": "password"})
}

func (h *Handler) Register(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
		Username string `json:"username"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	password := strings.TrimSpace(req.Password)
	username := strings.TrimSpace(req.Username)

	if username != "" && (len(username) < 3 || len(username) > 40 || !isValidUsername(username)) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid username"})
		return
	}
	if _, err := mail.ParseAddress(email); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid credentials"})
		return
	}
	if err := validateStrongPassword(password); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	token, user, requiresBilling, err := h.service.Register(username, email, password)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "already") {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "email already registered"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "register failed"})
		return
	}

	setAuthCookie(w, token, shouldUseSecureCookies())
	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"token":           token,
		"user":            user,
		"authMethod":      "password",
		"requiresBilling": requiresBilling,
	})
}

func (h *Handler) ForgotPassword(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email string `json:"email"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	resetToken := ""
	if _, err := mail.ParseAddress(email); err == nil {
		resetToken = h.service.RequestPasswordReset(email)
	}

	response := map[string]string{
		"message": "Si el correo existe, te enviaremos instrucciones para restablecer la contraseña.",
	}

	if !isProductionEnv() && resetToken != "" {
		response["resetToken"] = resetToken
		response["resetUrl"] = "/reset-password?token=" + resetToken
	}

	writeJSON(w, http.StatusOK, response)
}

func (h *Handler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Token       string `json:"token"`
		NewPassword string `json:"newPassword"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if strings.TrimSpace(req.Token) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid reset token"})
		return
	}

	newPassword := strings.TrimSpace(req.NewPassword)
	if err := validateStrongPassword(newPassword); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	if err := h.service.ResetPassword(req.Token, newPassword); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid or expired reset token"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "password updated"})
}

func (h *Handler) GoogleLogin(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		IDToken string `json:"idToken"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	token, user, requiresBilling, err := h.service.LoginWithGoogle(strings.TrimSpace(req.IDToken))
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid credentials"})
		return
	}

	setAuthCookie(w, token, shouldUseSecureCookies())
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"token":           token,
		"user":            user,
		"authMethod":      "google",
		"requiresBilling": requiresBilling,
	})
}

func (h *Handler) Logout(w http.ResponseWriter, _ *http.Request) {
	writeNoStore(w)
	clearAuthCookie(w, shouldUseSecureCookies())
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
	return
}

func (h *Handler) Me(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Name         *string   `json:"name"`
		Username     *string   `json:"username"`
		Email        *string   `json:"email"`
		University   *string   `json:"university"`
		Bio          *string   `json:"bio"`
		Links        *[]string `json:"links"`
		AvatarPreset *int      `json:"avatarPreset"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	name := user.Name
	if req.Name != nil {
		name = strings.TrimSpace(*req.Name)
	}

	username := user.Username
	if req.Username != nil {
		username = strings.TrimSpace(*req.Username)
	}

	email := user.Email
	if req.Email != nil {
		email = strings.ToLower(strings.TrimSpace(*req.Email))
	}

	bio := user.Bio
	if req.Bio != nil {
		bio = strings.TrimSpace(*req.Bio)
	}

	university := user.University
	if req.University != nil {
		university = strings.TrimSpace(*req.University)
	}

	links := user.Links
	if req.Links != nil {
		links = *req.Links
	}

	avatarPreset := user.AvatarPreset
	if req.AvatarPreset != nil {
		avatarPreset = *req.AvatarPreset
	}

	if len(username) < 3 || len(username) > 40 || !isValidUsername(username) {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid username"})
		return
	}

	updated, err := h.service.UpdateProfile(user.ID, usecase.ProfileUpdateRequest{
		Name:         name,
		Username:     username,
		Email:        email,
		University:   university,
		Bio:          bio,
		Links:        links,
		AvatarPreset: avatarPreset,
	})
	if err != nil {
		errText := strings.ToLower(err.Error())
		if strings.Contains(errText, "already") {
			if strings.Contains(errText, "email") {
				writeJSON(w, http.StatusConflict, map[string]string{"error": "email already in use"})
				return
			}
			writeJSON(w, http.StatusConflict, map[string]string{"error": "username already in use"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

func (h *Handler) GetPublicProfile(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	username := chi.URLParam(r, "username")
	profile, ok := h.service.GetPublicProfileByUsername(username)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}

	writeJSON(w, http.StatusOK, profile)
}

func (h *Handler) GetPublicProfileByID(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	userID := chi.URLParam(r, "id")
	profile, ok := h.service.GetPublicProfileByID(userID)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}

	writeJSON(w, http.StatusOK, profile)
}

func (h *Handler) UpdateMembership(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Plan string `json:"plan"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	updated, err := h.service.UpdateMembership(user.ID, req.Plan)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

func (h *Handler) ListLearningPaths(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListLearningPaths())
}

func (h *Handler) GetLearningPath(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetLearningPath(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "learning path not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ListGuidedCourses(w http.ResponseWriter, r *http.Request) {
	plan := domain.PlanBase
	if user, ok := h.OptionalAuth(r); ok {
		plan = user.Plan
	}
	writeJSON(w, http.StatusOK, h.service.ListGuidedCourses(plan))
}

func (h *Handler) GetGuidedCourse(w http.ResponseWriter, r *http.Request) {
	plan := domain.PlanBase
	if user, ok := h.OptionalAuth(r); ok {
		plan = user.Plan
	}
	item, ok := h.service.GetGuidedCourse(chi.URLParam(r, "id"), plan)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "guided course not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetModule(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetModule(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "module not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetLesson(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetLesson(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "lesson not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetContent(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetContent(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "content not found"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetProgressMe(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	writeJSON(w, http.StatusOK, h.service.GetProgress(user.ID))
}

func (h *Handler) GetRankings(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	limit, err := queryIntDefault(r, "limit", 20)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid limit"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListRankings(limit))
}

func (h *Handler) ListShopItems(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListShopItems())
}

func (h *Handler) GetShopMe(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	state, err := h.service.GetShopState(user.ID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, state)
}

func (h *Handler) UnlockShopItem(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		ItemID string `json:"itemId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	state, err := h.service.UnlockShopItem(user.ID, req.ItemID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, state)
}

func (h *Handler) EquipShopItem(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		ItemID string `json:"itemId"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	state, err := h.service.EquipShopItem(user.ID, req.ItemID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, state)
}

func (h *Handler) ListMyCourseProgress(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListMyCourseProgress(user.ID))
}

func (h *Handler) ListMyActivity(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	limit, err := queryIntDefault(r, "limit", 12)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid limit"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListMyActivity(user.ID, limit))
}

func (h *Handler) GetMyCourseProgress(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid course id"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.GetCourseProgress(user.ID, courseID))
}

func (h *Handler) SaveMyCourseProgress(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid course id"})
		return
	}

	var req usecase.CourseProgressUpsertRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	item, err := h.service.SaveCourseProgress(user.ID, courseID, req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetLiveRoomSnapshot(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	h.service.UpsertLivePresence(roomID, user)
	writeJSON(w, http.StatusOK, h.service.GetLiveRoomSnapshot(roomID))
}

func (h *Handler) ListActiveLiveRooms(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	if h.liveKitEnabled() {
		rooms, err := h.listLiveKitRooms(r.Context())
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "livekit rooms unavailable"})
			return
		}
		writeJSON(w, http.StatusOK, rooms)
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListActiveLiveRooms())
}

func (h *Handler) EndLiveRoom(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	if h.liveKitRoomRecordingEnabled() {
		for _, recording := range h.service.ListLiveRoomRecordings(roomID) {
			if recording.Status != domain.LiveRoomRecordingStatusRecording || strings.TrimSpace(recording.EgressID) == "" {
				continue
			}

			egressInfo, egressErr := h.liveKitStopRoomRecordingEgress(r.Context(), recording.EgressID)
			if egressErr == nil && egressInfo != nil {
				assetPath := recording.AssetPath
				if len(egressInfo.FileResults) > 0 {
					assetPath = locationToAssetPath(egressInfo.FileResults[0].GetLocation())
					if assetPath == "" {
						assetPath = strings.TrimSpace(egressInfo.FileResults[0].GetFilename())
					}
				}
				_, _ = h.service.FinalizeLiveRoomRecording(user, roomID, recording.ID, usecase.LiveRoomRecordingFinalizeRequest{
					AssetPath:   assetPath,
					PlaybackURL: recordingPlaybackURL(assetPath),
				})
			}
		}
	}

	if err := h.service.FinalizeLiveRoom(user.ID, roomID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) ListLiveRoomRecordings(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListLiveRoomRecordings(roomID))
}

func (h *Handler) StartLiveRoomRecording(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	item, err := h.service.StartLiveRoomRecording(user, roomID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	if h.liveKitRoomRecordingEnabled() {
		egressID, assetPath, playbackURL, egressErr := h.liveKitStartRoomRecordingEgress(r.Context(), roomID, item.ID)
		if egressErr != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": "failed starting livekit egress"})
			return
		}

		item, err = h.service.AttachLiveRoomRecordingEgress(user.ID, roomID, item.ID, egressID, assetPath, playbackURL)
		if err != nil {
			writeJSON(w, http.StatusBadGateway, map[string]string{"error": err.Error()})
			return
		}
	}

	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) FinalizeLiveRoomRecording(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	recordingID := strings.TrimSpace(chi.URLParam(r, "recordingID"))
	if recordingID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid recording id"})
		return
	}

	var req usecase.LiveRoomRecordingFinalizeRequest
	if r.Body != nil {
		_ = json.NewDecoder(r.Body).Decode(&req)
	}

	if item, exists := h.service.GetLiveRoomRecording(roomID, recordingID); exists && strings.TrimSpace(item.EgressID) != "" {
		if egressInfo, egressErr := h.liveKitStopRoomRecordingEgress(r.Context(), item.EgressID); egressErr == nil && egressInfo != nil {
			if len(egressInfo.FileResults) > 0 {
				assetPath := strings.TrimSpace(req.AssetPath)
				if assetPath == "" {
					assetPath = locationToAssetPath(egressInfo.FileResults[0].GetLocation())
					if assetPath == "" {
						assetPath = strings.TrimSpace(egressInfo.FileResults[0].GetFilename())
					}
				}
				if assetPath != "" {
					req.AssetPath = assetPath
				}
				if strings.TrimSpace(req.PlaybackURL) == "" {
					req.PlaybackURL = recordingPlaybackURL(assetPath)
				}
			}
		}
	}

	item, err := h.service.FinalizeLiveRoomRecording(user, roomID, recordingID, req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ReportClientError(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req usecase.ClientErrorTelemetryRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if err := h.service.RecordClientError(user.ID, req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusAccepted, map[string]string{"status": "accepted"})
}

func (h *Handler) ReportAccessAttempt(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req usecase.AccessAttemptAuditRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if err := h.service.RecordAccessAttempt(user.ID, req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusAccepted, map[string]string{"status": "accepted"})
}

func (h *Handler) PostLiveRoomMessage(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	roomID := strings.TrimSpace(chi.URLParam(r, "roomID"))
	if roomID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid room id"})
		return
	}

	var req struct {
		Body string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	item, err := h.service.AddLiveMessage(roomID, user, req.Body)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) SubmitContent(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req usecase.ExecuteRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	report, err := h.service.SubmitContent(user.ID, chi.URLParam(r, "id"), req)
	if err != nil {
		if errors.Is(err, usecase.ErrExecutionRateLimited) || errors.Is(err, usecase.ErrExecutionQuotaExhausted) {
			writeJSON(w, http.StatusTooManyRequests, map[string]interface{}{"error": err.Error(), "quota": report.Quota})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, report)
}

func (h *Handler) ListPosts(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListPosts(false))
}

func (h *Handler) GetPost(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetPost(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "post not found"})
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) CreatePost(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Title    string `json:"title"`
		Body     string `json:"body"`
		Category string `json:"category"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	post, err := h.service.CreatePost(user.ID, req.Title, req.Body, req.Category)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, post)
}

func (h *Handler) ListPostReplies(w http.ResponseWriter, r *http.Request) {
	postID := chi.URLParam(r, "id")
	writeJSON(w, http.StatusOK, h.service.ListPostReplies(postID))
}

func (h *Handler) CreatePostReply(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Body string `json:"body"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	reply, err := h.service.CreatePostReply(user.ID, chi.URLParam(r, "id"), req.Body)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, reply)
}

func (h *Handler) ReportPost(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Reason string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	report, err := h.service.ReportPost(user.ID, chi.URLParam(r, "id"), req.Reason)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, report)
}

func (h *Handler) ReportReply(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Reason string `json:"reason"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	report, err := h.service.ReportReply(user.ID, chi.URLParam(r, "id"), req.Reason)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, report)
}

func (h *Handler) VerifyReply(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	reply, err := h.service.VerifyReply(user.ID, chi.URLParam(r, "id"))
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "insufficient role"):
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "insufficient role"})
		case strings.Contains(errText, "already verified"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": "reply already verified"})
		case strings.Contains(errText, "reply not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "reply not found"})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusOK, reply)
}

func (h *Handler) InstructorQueue(w http.ResponseWriter, r *http.Request) {
	page, err := queryIntDefault(r, "page", 1)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid page"})
		return
	}
	pageSize, err := queryIntDefault(r, "pageSize", 8)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid page size"})
		return
	}

	posts := h.service.ListPosts(false)
	reports := h.service.ListOpenPostReports()
	queue := make([]map[string]interface{}, 0, len(posts)+len(reports))

	for _, item := range reports {
		topic := item.Reason
		if strings.TrimSpace(item.ReplyID) != "" {
			topic = "Respuesta reportada: " + item.Reason
		}
		queue = append(queue, map[string]interface{}{
			"ticketId":    item.ID,
			"source":      "community-report",
			"topic":       topic,
			"postId":      item.PostID,
			"replyId":     item.ReplyID,
			"reporter":    item.Reporter,
			"createdAt":   item.CreatedAt,
			"priority":    "high",
			"needsAction": true,
		})
	}

	for _, p := range posts {
		queue = append(queue, map[string]interface{}{
			"ticketId":    "review-" + p.ID,
			"source":      "community-post",
			"topic":       p.Title,
			"createdAt":   p.CreatedAt,
			"priority":    "medium",
			"needsAction": true,
		})
	}

	total := len(queue)
	page, pageSize, start, end := paginateBounds(total, page, pageSize)
	w.Header().Set("X-Total-Count", strconv.Itoa(total))
	w.Header().Set("X-Page", strconv.Itoa(page))
	w.Header().Set("X-Page-Size", strconv.Itoa(pageSize))
	writeJSON(w, http.StatusOK, queue[start:end])
}

func (h *Handler) InstructorResolveReport(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	report, err := h.service.ReviewPostReport(user.ID, chi.URLParam(r, "id"), "resolved")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, report)
}

func (h *Handler) InstructorDismissReport(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	report, err := h.service.ReviewPostReport(user.ID, chi.URLParam(r, "id"), "dismissed")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, report)
}

func (h *Handler) InstructorReportHistory(w http.ResponseWriter, r *http.Request) {
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	days := 30
	page := 1
	pageSize := 12

	if rawPage := strings.TrimSpace(r.URL.Query().Get("page")); rawPage != "" {
		parsed, err := strconv.Atoi(rawPage)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid page"})
			return
		}
		page = parsed
	}

	if rawPageSize := strings.TrimSpace(r.URL.Query().Get("pageSize")); rawPageSize != "" {
		parsed, err := strconv.Atoi(rawPageSize)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid page size"})
			return
		}
		pageSize = parsed
	}

	if rawDays := strings.TrimSpace(r.URL.Query().Get("days")); rawDays != "" {
		parsed, err := strconv.Atoi(rawDays)
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid days"})
			return
		}
		days = parsed
	}

	history, err := h.service.ListReportHistory(status, days)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	total := len(history)
	page, pageSize, start, end := paginateBounds(total, page, pageSize)
	w.Header().Set("X-Total-Count", strconv.Itoa(total))
	w.Header().Set("X-Page", strconv.Itoa(page))
	w.Header().Set("X-Page-Size", strconv.Itoa(pageSize))
	writeJSON(w, http.StatusOK, history[start:end])
}

func (h *Handler) InstructorSubmitProposal(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req usecase.ProposalSubmissionRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	proposal, err := h.service.SubmitProposal(user.ID, req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, proposal)
}

func (h *Handler) InstructorMyProposals(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	status := strings.TrimSpace(r.URL.Query().Get("status"))
	writeJSON(w, http.StatusOK, h.service.ListMyProposals(user.ID, status))
}

func (h *Handler) AdminUpsertLearningPath(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.LearningPath
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertLearningPath(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertGuidedCourse(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.GuidedCourse
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertGuidedCourse(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertModule(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Module
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertModule(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertLesson(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Lesson
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertLesson(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertContent(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.ContentItem
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpsertContent(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) GetContentCatalog(w http.ResponseWriter, _ *http.Request) {
	catalog, ok := h.service.GetContentCatalog()
	if !ok || len(catalog) == 0 {
		writeJSON(w, http.StatusOK, []interface{}{})
		return
	}
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(catalog)
}

func (h *Handler) ReplaceContentCatalog(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 4<<20))
	if err != nil || len(strings.TrimSpace(string(body))) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	var parsed []json.RawMessage
	if err := json.Unmarshal(body, &parsed); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	if err := h.service.ReplaceContentCatalog(user.ID, body); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminListContentCatalogVersions(w http.ResponseWriter, r *http.Request) {
	limit := 20
	if raw := strings.TrimSpace(r.URL.Query().Get("limit")); raw != "" {
		parsed, err := strconv.Atoi(raw)
		if err == nil && parsed > 0 {
			limit = parsed
		}
	}

	writeJSON(w, http.StatusOK, h.service.ListContentCatalogVersions(limit))
}

func (h *Handler) AdminGetContentCatalogState(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.GetContentCatalogState())
}

func (h *Handler) AdminPublishContentCatalogVersion(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Version                  int    `json:"version"`
		ExpectedPublishedVersion int    `json:"expectedPublishedVersion"`
		Reason                   string `json:"reason"`
		Confirm                  string `json:"confirm"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	if strings.ToUpper(strings.TrimSpace(req.Confirm)) != "PUBLICAR" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "confirm must be PUBLICAR"})
		return
	}
	if err := h.service.PublishContentCatalogVersion(user.ID, req.ExpectedPublishedVersion, req.Version, req.Reason); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminRollbackContentCatalogVersion(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "unauthorized"})
		return
	}

	var req struct {
		Version                  int    `json:"version"`
		ExpectedPublishedVersion int    `json:"expectedPublishedVersion"`
		Reason                   string `json:"reason"`
		Confirm                  string `json:"confirm"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	if strings.ToUpper(strings.TrimSpace(req.Confirm)) != "ROLLBACK" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "confirm must be ROLLBACK"})
		return
	}
	if err := h.service.RollbackContentCatalogVersion(user.ID, req.ExpectedPublishedVersion, req.Version, req.Reason); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminCompareContentCatalogVersions(w http.ResponseWriter, r *http.Request) {
	baseVersion, err := strconv.Atoi(strings.TrimSpace(r.URL.Query().Get("base")))
	if err != nil || baseVersion <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid base version"})
		return
	}
	targetVersion, err := strconv.Atoi(strings.TrimSpace(r.URL.Query().Get("target")))
	if err != nil || targetVersion <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid target version"})
		return
	}

	comparison, cmpErr := h.service.CompareContentCatalogVersions(baseVersion, targetVersion)
	if cmpErr != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": cmpErr.Error()})
		return
	}

	writeJSON(w, http.StatusOK, comparison)
}

func (h *Handler) AdminUpdateXPConfig(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var cfg domain.XPConfig
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}
	h.service.UpdateXPConfig(user.ID, cfg)
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminListUsers(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListUsers())
}

func (h *Handler) AdminListMonitors(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListMonitorAccounts())
}

func (h *Handler) AdminCreateMonitor(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req usecase.AdminCreateMonitorRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if err := validateStrongPassword(strings.TrimSpace(req.Password)); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	item, err := h.service.CreateMonitorAccount(user.ID, req)
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "already in use"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) AdminUpdateMonitor(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req usecase.AdminUpdateMonitorRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	if req.Password != nil {
		if err := validateStrongPassword(strings.TrimSpace(*req.Password)); err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
			return
		}
	}

	item, err := h.service.UpdateMonitorAccount(user.ID, chi.URLParam(r, "id"), req)
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		case strings.Contains(errText, "already in use"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) AdminDeleteMonitor(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	err := h.service.DeleteMonitorAccount(user.ID, chi.URLParam(r, "id"))
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		case strings.Contains(errText, "cannot delete"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (h *Handler) AdminSetUserStatus(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req struct {
		IsActive bool `json:"isActive"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	item, err := h.service.SetUserAccountActive(user.ID, chi.URLParam(r, "id"), req.IsActive)
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		case strings.Contains(errText, "cannot") || strings.Contains(errText, "insufficient"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) AdminHardDeleteUser(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	err := h.service.PermanentlyDeleteUserAccount(user.ID, chi.URLParam(r, "id"))
	if err != nil {
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		case strings.Contains(errText, "cannot") || strings.Contains(errText, "insufficient"):
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "deleted"})
}

func (h *Handler) AdminMonitorMetrics(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListMonitorPerformance())
}

func (h *Handler) AdminListPayments(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListPaymentEvents())
}

func (h *Handler) AdminMetrics(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.GetMetrics())
}

func (h *Handler) AdminModerateHidePost(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	postID := chi.URLParam(r, "id")
	if err := h.service.HidePost(user.ID, postID); err != nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "hidden"})
}

func (h *Handler) AdminAuditLogs(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListAuditLogs())
}

func (h *Handler) AdminListProposals(w http.ResponseWriter, r *http.Request) {
	status := strings.TrimSpace(r.URL.Query().Get("status"))
	writeJSON(w, http.StatusOK, h.service.ListProposals(status))
}

func (h *Handler) AdminApproveProposal(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var req struct {
		Note string `json:"note"`
	}
	_ = json.NewDecoder(r.Body).Decode(&req)

	proposal, err := h.service.ReviewProposal(user.ID, chi.URLParam(r, "id"), "approved", req.Note)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, proposal)
}

func (h *Handler) AdminRejectProposal(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var req struct {
		Note string `json:"note"`
	}
	_ = json.NewDecoder(r.Body).Decode(&req)

	proposal, err := h.service.ReviewProposal(user.ID, chi.URLParam(r, "id"), "rejected", req.Note)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, proposal)
}

func (h *Handler) AdminGetAuthRateLimit(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.GetAuthRateLimitConfig())
}

func (h *Handler) AdminUpdateAuthRateLimit(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var req domain.AuthRateLimitConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid payload"})
		return
	}

	cfg, err := h.service.UpdateAuthRateLimitConfig(user.ID, req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, cfg)
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func nowISO() string {
	return time.Now().Format(time.RFC3339)
}

func isValidUsername(value string) bool {
	for _, r := range value {
		if (r >= 'a' && r <= 'z') || (r >= 'A' && r <= 'Z') || (r >= '0' && r <= '9') {
			continue
		}
		switch r {
		case '.', '-', '_':
			continue
		default:
			return false
		}
	}
	return true
}

func shouldUseSecureCookies() bool {
	appEnv := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	cookieSecure := strings.ToLower(strings.TrimSpace(os.Getenv("COOKIE_SECURE")))
	return appEnv == "production" || cookieSecure == "true" || cookieSecure == "1"
}

func isProductionEnv() bool {
	appEnv := strings.ToLower(strings.TrimSpace(os.Getenv("APP_ENV")))
	return appEnv == "production"
}

func validateStrongPassword(password string) error {
	if len(password) < 12 {
		return httpError("La contraseña debe tener al menos 12 caracteres.")
	}

	hasUpper := false
	hasLower := false
	hasDigit := false
	hasSymbol := false

	for _, r := range password {
		switch {
		case unicode.IsUpper(r):
			hasUpper = true
		case unicode.IsLower(r):
			hasLower = true
		case unicode.IsDigit(r):
			hasDigit = true
		default:
			hasSymbol = true
		}
	}

	if !hasUpper || !hasLower || !hasDigit || !hasSymbol {
		return httpError("La contraseña debe incluir mayúscula, minúscula, número y símbolo.")
	}

	return nil
}

type httpError string

func (e httpError) Error() string {
	return string(e)
}

func setAuthCookie(w http.ResponseWriter, token string, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     authCookieName,
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   24 * 60 * 60,
	})
}

func clearAuthCookie(w http.ResponseWriter, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     authCookieName,
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteLaxMode,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
	})
}

func writeNoStore(w http.ResponseWriter) {
	w.Header().Set("Cache-Control", "no-store")
	w.Header().Set("Pragma", "no-cache")
}

func queryIntDefault(r *http.Request, key string, fallback int) (int, error) {
	raw := strings.TrimSpace(r.URL.Query().Get(key))
	if raw == "" {
		return fallback, nil
	}
	return strconv.Atoi(raw)
}

func paginateBounds(total, page, pageSize int) (int, int, int, int) {
	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 1
	}
	if pageSize > 100 {
		pageSize = 100
	}

	start := (page - 1) * pageSize
	if start > total {
		start = total
	}
	end := start + pageSize
	if end > total {
		end = total
	}

	return page, pageSize, start, end
}
