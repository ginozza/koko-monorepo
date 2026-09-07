package http

import (
	crand "crypto/rand"
	"crypto/sha256"
	"encoding/json"
	"errors"
	"fmt"
	"github.com/go-chi/chi/v5"
	"io"
	"log"
	"math/big"
	"net/http"
	"net/mail"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"

	"koko/api/internal/domain"
	"koko/api/internal/usecase"
)

type Handler struct {
	service              *usecase.PlatformService
	allowedOrigin        string
	parsedAllowedOrigins []string
}

func NewHandler(service *usecase.PlatformService, allowedOrigin string) *Handler {
	trimmedOrigin := strings.TrimSpace(allowedOrigin)
	return &Handler{
		service:              service,
		allowedOrigin:        trimmedOrigin,
		parsedAllowedOrigins: parseAllowedOrigins(trimmedOrigin),
	}
}

func (h *Handler) allowedOriginsList() []string {
	return h.parsedAllowedOrigins
}

func (h *Handler) Health(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok", "service": "koko-api"})
}

func (h *Handler) Login(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if ok, ttl, err := h.service.CheckAuthRateLimit("login:"+email, 5, 1*time.Minute); err != nil {
		log.Printf("rate limit check error (fail-closed): %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
		return
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiados intentos, intenta mÃ¡s tarde"})
		return
	}

	password := strings.TrimSpace(req.Password)
	if _, err := mail.ParseAddress(email); err != nil || password == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "credenciales invalidas"})
		return
	}

	token, user, err := h.service.Login(email, password)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "credenciales invalidas"})
		return
	}

	setAuthCookie(w, token, shouldUseSecureCookies())

	response := map[string]interface{}{
		"token":      token,
		"user":       user,
		"authMethod": "password",
	}
	if user.PlanExpiresAt != nil && time.Now().After(*user.PlanExpiresAt) {
		response["planExpired"] = true
	}
	writeJSON(w, http.StatusOK, response)
}

func (h *Handler) MonitorLogin(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email    string `json:"email"`
		Password string `json:"password"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	password := strings.TrimSpace(req.Password)
	if _, err := mail.ParseAddress(email); err != nil || password == "" {
		h.service.RecordMonitorLoginAttempt("anonymous", "denied_credentials", "invalid_email_or_password")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "credenciales invalidas"})
		return
	}

	token, user, err := h.service.Login(email, password)
	if err != nil {
		h.service.RecordMonitorLoginAttempt("anonymous", "denied_credentials", "invalid_credentials")
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "credenciales invalidas"})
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
		Email           string `json:"email"`
		Password        string `json:"password"`
		Username        string `json:"username"`
		BirthDate       string `json:"birthDate"` // YYYY-MM-DD
		AcceptedTerms   bool   `json:"acceptedTerms"`
		AcceptedPrivacy bool   `json:"acceptedPrivacy"`
		TermsVersion    string `json:"termsVersion"`
		PrivacyVersion  string `json:"privacyVersion"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	// Validate age: must be 18+
	birthDate, err := time.Parse("2006-01-02", strings.TrimSpace(req.BirthDate))
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "fecha de nacimiento invalida"})
		return
	}
	age := time.Now().Year() - birthDate.Year()
	if time.Now().YearDay() < birthDate.YearDay() {
		age--
	}
	if age < 18 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "debes ser mayor de 18 anos para registrarte en Koko"})
		return
	}

	// Rate limiting by IP or email (here by email if provided, otherwise by IP could be better but let's use email/username)
	identifier := strings.ToLower(strings.TrimSpace(req.Email))
	if identifier == "" {
		identifier = r.RemoteAddr
	}
	if ok, ttl, err := h.service.CheckAuthRateLimit("register:"+identifier, 3, 5*time.Minute); err != nil {
		log.Printf("rate limit check error (fail-closed): %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
		return
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiados intentos de registro"})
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
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "credenciales invalidas"})
		return
	}
	if err := usecase.ValidateStrongPassword(password); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	if !req.AcceptedTerms || !req.AcceptedPrivacy {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "debes aceptar los términos y la política de datos"})
		return
	}

	termsVersion := strings.TrimSpace(req.TermsVersion)
	privacyVersion := strings.TrimSpace(req.PrivacyVersion)
	if termsVersion == "" || privacyVersion == "" {
		for _, doc := range h.service.ListPublishedLegalDocuments() {
			if termsVersion == "" && doc.DocumentType == domain.LegalDocumentTerms {
				termsVersion = doc.Version
			}
			if privacyVersion == "" && doc.DocumentType == domain.LegalDocumentPrivacy {
				privacyVersion = doc.Version
			}
		}
	}

	token, user, requiresBilling, err := h.service.RegisterWithLegalAcceptance(
		username,
		email,
		password,
		req.BirthDate,
		legalAcceptanceInput(r, termsVersion, privacyVersion, req.BirthDate, "register_password"),
	)
	if err != nil {
		if strings.Contains(strings.ToLower(err.Error()), "already") {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "ya existe una cuenta con este correo"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "no se pudo completar el registro"})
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	if ok, ttl, err := h.service.CheckAuthRateLimit("forgot:"+email, 2, 10*time.Minute); err != nil {
		log.Printf("rate limit check error (fail-closed): %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
		return
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "ya has solicitado un cÃ³digo recientemente"})
		return
	}

	resetToken := ""
	if _, err := mail.ParseAddress(email); err == nil {
		resetToken = h.service.RequestPasswordReset(email)
	}

	response := map[string]string{
		"message": "Si el correo existe, te enviaremos instrucciones para restablecer la contraseÃ±a.",
	}

	if appEnv != "production" && os.Getenv("DEBUG_AUTH") == "true" && resetToken != "" {
		response["resetToken"] = resetToken
		response["resetUrl"] = "/reset-password?token=" + resetToken + "&email=" + url.QueryEscape(req.Email)
	}

	writeJSON(w, http.StatusOK, response)
}

func (h *Handler) ResetPassword(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		Email       string `json:"email"`
		Token       string `json:"token"` // This is the 6-digit code
		NewPassword string `json:"newPassword"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	email := strings.ToLower(strings.TrimSpace(req.Email))
	code := strings.TrimSpace(req.Token)
	if email == "" || code == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "email and code are required"})
		return
	}

	// Rate limit by email: max 5 attempts per 15 minutes
	if ok, ttl, err := h.service.CheckAuthRateLimit("reset:"+email, 5, 15*time.Minute); err != nil {
		log.Printf("rate limit check error for reset password: %v", err)
		writeJSON(w, http.StatusServiceUnavailable, map[string]string{"error": "servicio no disponible"})
		return
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiados intentos, intenta mÃ¡s tarde"})
		return
	}

	// We reconstruct the token format used in PlatformService
	fullToken := code + ":" + email
	if err := h.service.ResetPassword(fullToken, req.NewPassword); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "ContraseÃ±a restablecida con Ã©xito."})
}

func (h *Handler) GoogleLogin(w http.ResponseWriter, r *http.Request) {
	writeNoStore(w)

	var req struct {
		IDToken         string `json:"idToken"`
		BirthDate       string `json:"birthDate"`
		AcceptedTerms   bool   `json:"acceptedTerms"`
		AcceptedPrivacy bool   `json:"acceptedPrivacy"`
		TermsVersion    string `json:"termsVersion"`
		PrivacyVersion  string `json:"privacyVersion"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	registeringWithGoogle := strings.TrimSpace(req.BirthDate) != "" ||
		strings.TrimSpace(req.TermsVersion) != "" ||
		strings.TrimSpace(req.PrivacyVersion) != ""
	if registeringWithGoogle {
		birthDate, err := time.Parse("2006-01-02", strings.TrimSpace(req.BirthDate))
		if err != nil {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "fecha de nacimiento invalida"})
			return
		}
		age := time.Now().Year() - birthDate.Year()
		if time.Now().YearDay() < birthDate.YearDay() {
			age--
		}
		if age < 18 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "debes ser mayor de 18 anos para registrarte en Koko"})
			return
		}
		if !req.AcceptedTerms || !req.AcceptedPrivacy {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "debes aceptar los términos y la política de datos"})
			return
		}
	}

	token, user, requiresBilling, err := h.service.LoginWithGoogleWithLegalAcceptance(
		strings.TrimSpace(req.IDToken),
		legalAcceptanceInput(r, req.TermsVersion, req.PrivacyVersion, req.BirthDate, "register_google"),
	)
	if err != nil {
		if strings.Contains(err.Error(), "legal acceptance") || strings.Contains(err.Error(), "birth date") {
			writeJSON(w, http.StatusPreconditionRequired, map[string]string{"error": "para crear una cuenta con Google usa el registro y acepta los documentos legales"})
			return
		}
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "credenciales invalidas"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	writeJSON(w, http.StatusOK, user)
}

func (h *Handler) UpdateProfile(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
				writeJSON(w, http.StatusConflict, map[string]string{"error": "el email ya esta en uso"})
				return
			}
			writeJSON(w, http.StatusConflict, map[string]string{"error": "el nombre de usuario ya esta en uso"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

func (h *Handler) GetPublicProfile(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	username := chi.URLParam(r, "username")
	profile, ok := h.service.GetPublicProfileByUsername(username)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}

	writeJSONCached(w, http.StatusOK, profile, 300)
}

func (h *Handler) GetPublicProfileByID(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	userID := chi.URLParam(r, "id")
	profile, ok := h.service.GetPublicProfileByID(userID)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}

	writeJSONCached(w, http.StatusOK, profile, 300)
}

// Public variants (no auth) for marketing pages.
func (h *Handler) GetPublicProfilePublic(w http.ResponseWriter, r *http.Request) {
	username := chi.URLParam(r, "username")
	profile, ok := h.service.GetPublicProfileByUsername(username)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}
	writeJSONCached(w, http.StatusOK, profile, 300)
}

func (h *Handler) GetPublicProfileByIDPublic(w http.ResponseWriter, r *http.Request) {
	userID := chi.URLParam(r, "id")
	profile, ok := h.service.GetPublicProfileByID(userID)
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "profile not found"})
		return
	}
	writeJSONCached(w, http.StatusOK, profile, 300)
}

func (h *Handler) RequestAccountDeletion(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	if err := h.service.RequestAccountDeletion(user.ID); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "error procesando la solicitud"})
		return
	}

	// Sign out user locally
	clearAuthCookie(w, shouldUseSecureCookies())
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) UpdateMembership(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		Plan string `json:"plan"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	updated, err := h.service.UpdateMembership(user.ID, req.Plan)
	if err != nil {
		if errors.Is(err, usecase.ErrPaymentRequired) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": "Debes completar el pago para activar este plan.", "code": "payment_required", "redirect": "/billing"})
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, updated)
}

func (h *Handler) ListLearningPaths(w http.ResponseWriter, r *http.Request) {
	page, _ := queryIntDefault(r, "page", 1)
	pageSize, _ := queryIntDefault(r, "limit", 50)
	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 1
	}
	if pageSize > 500 {
		pageSize = 500
	}
	offset := (page - 1) * pageSize

	items, total := h.service.ListLearningPaths(offset, pageSize)
	w.Header().Set("X-Total-Count", strconv.Itoa(total))
	writeJSONCached(w, http.StatusOK, map[string]interface{}{
		"items": items,
		"total": total,
		"page":  page,
		"pages": (total + pageSize - 1) / max(pageSize, 1),
	}, 60)
}

func (h *Handler) GetLearningPath(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetLearningPath(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "learning path not found"})
		return
	}
	writeJSONCached(w, http.StatusOK, item, 300)
}

func (h *Handler) ListGuidedCourses(w http.ResponseWriter, r *http.Request) {
	plan := domain.PlanBase
	if user, ok := h.OptionalAuth(r); ok {
		plan = user.Plan
	}
	page, _ := queryIntDefault(r, "page", 1)
	pageSize, _ := queryIntDefault(r, "limit", 50)
	if page < 1 {
		page = 1
	}
	if pageSize < 1 {
		pageSize = 1
	}
	if pageSize > 500 {
		pageSize = 500
	}
	offset := (page - 1) * pageSize

	items, total := h.service.ListGuidedCourses(plan, offset, pageSize)
	w.Header().Set("X-Total-Count", strconv.Itoa(total))
	writeJSONCached(w, http.StatusOK, map[string]interface{}{
		"items": items,
		"total": total,
		"page":  page,
		"pages": (total + pageSize - 1) / max(pageSize, 1),
	}, 60)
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
	writeJSONCached(w, http.StatusOK, item, 300)
}

func (h *Handler) GetModule(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetModule(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "module not found"})
		return
	}
	writeJSONCached(w, http.StatusOK, item, 300)
}

func (h *Handler) GetLesson(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	item, ok := h.service.GetLesson(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "lesson not found"})
		return
	}
	if user, ok := currentUser(r); ok && usecase.IsTrialLearner(user) {
		if !h.service.TrialLessonAllowed(item.ID) {
			writeUpgradeRequired(w)
			return
		}
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetContent(w http.ResponseWriter, r *http.Request) {
	w.Header().Set("Cache-Control", "private, no-store")
	if user, ok := currentUser(r); ok && usecase.IsTrialLearner(user) && !h.service.TrialContentAllowed(chi.URLParam(r, "id")) {
		writeUpgradeRequired(w)
		return
	}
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	writeJSONPrivateCached(w, http.StatusOK, h.service.GetProgress(user.ID), 15)
}

// GetLearningProfile returns the 6-axis learning profile for a given username.
// The requesting user can fetch their own profile; monitors and admins can fetch any profile.
func (h *Handler) GetLearningProfile(w http.ResponseWriter, r *http.Request) {
	requester, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	username := chi.URLParam(r, "username")
	if username == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "username requerido"})
		return
	}

	// Resolve username → user ID via the public profile (already normalises username).
	targetProfile, found := h.service.GetPublicProfileByUsername(username)
	if !found {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "usuario no encontrado"})
		return
	}

	// Only the user themselves, monitors, or admins can view the learning profile.
	isOwner := requester.ID == targetProfile.ID
	isPrivileged := requester.Role == domain.RoleAdmin || requester.Role == domain.RoleInstructor
	if !isOwner && !isPrivileged {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "acceso no autorizado"})
		return
	}

	profile := h.service.GetLearningProfile(targetProfile.ID)
	writeJSONPrivateCached(w, http.StatusOK, profile, 30)
}

func (h *Handler) GetRankings(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	limit, err := queryIntDefault(r, "limit", 20)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limite invalido"})
		return
	}

	writeJSONCached(w, http.StatusOK, h.service.ListRankings(limit), 60)
}

func (h *Handler) ListShopItems(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	writeJSONCached(w, http.StatusOK, h.service.ListShopItems(), 60)
}

func (h *Handler) GetShopMe(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	state, err := h.service.GetShopState(user.ID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSONPrivateCached(w, http.StatusOK, state, 15)
}

func (h *Handler) UnlockShopItem(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		ItemID string `json:"itemId"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		ItemID string `json:"itemId"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListMyCourseProgress(user.ID))
}

func (h *Handler) ListMyActivity(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	limit, err := queryIntDefault(r, "limit", 12)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "limite invalido"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.ListMyActivity(user.ID, limit))
}

func (h *Handler) GetMyCourseProgress(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}

	writeJSON(w, http.StatusOK, h.service.GetCourseProgress(user.ID, courseID))
}

func (h *Handler) SaveMyCourseProgress(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}

	var req usecase.CourseProgressUpsertRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	item, err := h.service.SaveCourseProgress(user.ID, courseID, req)
	if err != nil {
		if errors.Is(err, usecase.ErrTrialCompleted) {
			writeUpgradeRequired(w)
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) GetMyCourseEnrollment(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}
	item, exists := h.service.GetMyCourseEnrollment(user.ID, courseID)
	if !exists {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "not enrolled"})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) EnrollInCourse(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	item, err := h.service.EnrollInCourse(user.ID, courseID)
	if err != nil {
		if errors.Is(err, usecase.ErrTrialCompleted) { writeUpgradeRequired(w); return }
		errText := strings.ToLower(strings.TrimSpace(err.Error()))
		switch {
		case strings.Contains(errText, "not found"):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
		default:
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		}
		return
	}
	writeJSON(w, http.StatusCreated, item)
}

func (h *Handler) GetCourseMetadataPublic(w http.ResponseWriter, r *http.Request) {
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}
	writeJSONCached(w, http.StatusOK, h.service.GetCourseMetadata(courseID), 300)
}

func (h *Handler) ListCourseMonitorsPublic(w http.ResponseWriter, r *http.Request) {
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}
	writeJSON(w, http.StatusOK, h.service.ListCourseMonitors(courseID))
}

func (h *Handler) UpsertCourseMetadata(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	var req struct {
		WhatYouWillLearn       []string `json:"whatYouWillLearn"`
		Skills                 []string `json:"skills"`
		EstimatedDurationHours float64  `json:"estimatedDurationHours"`
		Level                  string   `json:"level"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	item, err := h.service.UpsertCourseMetadata(user.ID, domain.CourseMetadata{
		CourseID:               courseID,
		WhatYouWillLearn:       req.WhatYouWillLearn,
		Skills:                 req.Skills,
		EstimatedDurationHours: req.EstimatedDurationHours,
		Level:                  domain.CourseLevel(strings.ToLower(strings.TrimSpace(req.Level))),
	})
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ListCourseReviewsPublic(w http.ResponseWriter, r *http.Request) {
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	if courseID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "curso no encontrado"})
		return
	}
	writeJSONCached(w, http.StatusOK, h.service.ListCourseReviews(courseID, 3), 300)
}

func (h *Handler) UpsertCourseReview(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	courseID := strings.TrimSpace(chi.URLParam(r, "courseID"))
	var req struct {
		Rating  float64 `json:"rating"`
		Comment string  `json:"comment"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	item, err := h.service.UpsertCourseReview(user.ID, courseID, req.Rating, req.Comment)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, item)
}

func (h *Handler) ReportClientError(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req usecase.ClientErrorTelemetryRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req usecase.AccessAttemptAuditRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if err := h.service.RecordAccessAttempt(user.ID, req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusAccepted, map[string]string{"status": "accepted"})
}

func (h *Handler) SubmitContent(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req usecase.ExecuteRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<18) // 256KB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	report, err := h.service.SubmitContent(user.ID, chi.URLParam(r, "id"), req)
	if err != nil {
		if errors.Is(err, usecase.ErrExecutionRateLimited) || errors.Is(err, usecase.ErrExecutionQuotaExhausted) {
			writeJSON(w, http.StatusTooManyRequests, map[string]interface{}{"error": err.Error(), "quota": report.Quota})
			return
		}
		if errors.Is(err, usecase.ErrTrialCompleted) {
			writeUpgradeRequired(w)
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, report)
}

func (h *Handler) ListPosts(w http.ResponseWriter, r *http.Request) {
	search := strings.TrimSpace(r.URL.Query().Get("search"))
	writeJSONCached(w, http.StatusOK, h.service.ListPosts(false, search), 60)
}

func (h *Handler) GetPost(w http.ResponseWriter, r *http.Request) {
	item, ok := h.service.GetPost(chi.URLParam(r, "id"))
	if !ok {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "post not found"})
		return
	}

	writeJSONCached(w, http.StatusOK, item, 60)
}

func (h *Handler) CreatePost(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	if ok, ttl, err := h.service.CheckAuthRateLimit("post:"+user.ID, 3, 1*time.Minute); err != nil {
		log.Printf("rate limit check failed (allowing request): %v", err)
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiados posts, intenta mÃ¡s tarde"})
		return
	}

	var req struct {
		Title    string `json:"title"`
		Body     string `json:"body"`
		Category string `json:"category"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
	writeJSONCached(w, http.StatusOK, h.service.ListPostReplies(postID), 60)
}

func (h *Handler) CreatePostReply(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	if ok, ttl, err := h.service.CheckAuthRateLimit("reply:"+user.ID, 5, 1*time.Minute); err != nil {
		log.Printf("rate limit check failed (allowing request): %v", err)
	} else if !ok {
		w.Header().Set("Retry-After", strconv.Itoa(int(ttl.Seconds())))
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "demasiadas respuestas, intenta mÃ¡s tarde"})
		return
	}

	var req struct {
		Body string `json:"body"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		Reason string `json:"reason"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		Reason string `json:"reason"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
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
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "pagina invalida"})
		return
	}
	pageSize, err := queryIntDefault(r, "pageSize", 8)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "tamano de pagina invalido"})
		return
	}

	posts := h.service.ListPosts(false, "")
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
	page, err := queryIntDefault(r, "page", 1)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "pagina invalida"})
		return
	}
	pageSize, err := queryIntDefault(r, "pageSize", 12)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "tamano de pagina invalido"})
		return
	}
	days, err := queryIntDefault(r, "days", 30)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid days"})
		return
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req usecase.ProposalSubmissionRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	status := strings.TrimSpace(r.URL.Query().Get("status"))
	writeJSON(w, http.StatusOK, h.service.ListMyProposals(user.ID, status))
}

func (h *Handler) AdminUpsertLearningPath(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.LearningPath
	r.Body = http.MaxBytesReader(w, r.Body, 1<<22) // 4MB limit
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpsertLearningPath(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminDeleteLearningPath(w http.ResponseWriter, r *http.Request) {
	if err := h.service.DeleteLearningPath(chi.URLParam(r, "id")); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertGuidedCourse(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.GuidedCourse
	r.Body = http.MaxBytesReader(w, r.Body, 1<<22) // 4MB limit
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpsertGuidedCourse(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertModule(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Module
	r.Body = http.MaxBytesReader(w, r.Body, 1<<22) // 4MB limit
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpsertModule(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertLesson(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.Lesson
	r.Body = http.MaxBytesReader(w, r.Body, 1<<22) // 4MB limit
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpsertLesson(user.ID, item)
	writeJSON(w, http.StatusCreated, map[string]string{"status": "ok"})
}

func (h *Handler) AdminUpsertContent(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var item domain.ContentItem
	r.Body = http.MaxBytesReader(w, r.Body, 1<<22) // 4MB limit
	if err := json.NewDecoder(r.Body).Decode(&item); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
	w.Header().Set("Cache-Control", "public, max-age=300")
	w.Header().Set("ETag", fmt.Sprintf(`"%x"`, sha256OfBytes(catalog)))
	w.WriteHeader(http.StatusOK)
	_, _ = w.Write(catalog)
}

func (h *Handler) ReplaceContentCatalog(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	body, err := io.ReadAll(io.LimitReader(r.Body, 4<<20))
	if err != nil || len(strings.TrimSpace(string(body))) == 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	var parsed []json.RawMessage
	if err := json.Unmarshal(body, &parsed); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	// Safety: reject empty catalog replacements (prevents accidental data loss)
	if len(parsed) == 0 {
		existing, exists := h.service.GetContentCatalog()
		if exists && len(existing) > 0 {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "no se permite reemplazar el catalogo con un array vacio. Usa la opcion de eliminar cursos individualmente."})
			return
		}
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		Version                  int    `json:"version"`
		ExpectedPublishedVersion int    `json:"expectedPublishedVersion"`
		Reason                   string `json:"reason"`
		Confirm                  string `json:"confirm"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		Version                  int    `json:"version"`
		ExpectedPublishedVersion int    `json:"expectedPublishedVersion"`
		Reason                   string `json:"reason"`
		Confirm                  string `json:"confirm"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&cfg); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpdateXPConfig(user.ID, cfg)
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) AdminListUsers(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListUsers())
}

func (h *Handler) AdminCreateUser(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req usecase.AdminCreateUserRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if err := usecase.ValidateStrongPassword(strings.TrimSpace(req.Password)); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	item, err := h.service.CreateUser(user.ID, req)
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

func (h *Handler) AdminListMonitors(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListMonitorAccounts())
}

func (h *Handler) AdminCreateMonitor(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req usecase.AdminCreateMonitorRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if err := usecase.ValidateStrongPassword(strings.TrimSpace(req.Password)); err != nil {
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if req.Password != nil {
		if err := usecase.ValidateStrongPassword(strings.TrimSpace(*req.Password)); err != nil {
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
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

func (h *Handler) AdminUpdateUserPlan(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)

	var req usecase.AdminUpdateUserPlanRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	item, err := h.service.UpdateUserPlan(user.ID, chi.URLParam(r, "id"), req.Plan, req.PlanExpiresAt)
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

func (h *Handler) AdminListTransactions(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, h.service.ListTransactions())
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

func (h *Handler) AdminTimeSeries(w http.ResponseWriter, r *http.Request) {
	months, _ := queryIntDefault(r, "months", 12)
	if months < 1 {
		months = 1
	}
	if months > 36 {
		months = 36
	}
	writeJSON(w, http.StatusOK, h.service.GetAdminTimeSeries(months))
}

func (h *Handler) AdminAuditLogsFiltered(w http.ResponseWriter, r *http.Request) {
	action := strings.TrimSpace(r.URL.Query().Get("action"))
	days, _ := queryIntDefault(r, "days", 7)
	if days < 1 {
		days = 1
	}
	if days > 365 {
		days = 365
	}
	limit, _ := queryIntDefault(r, "limit", 100)
	if limit < 1 {
		limit = 1
	}
	if limit > 500 {
		limit = 500
	}
	writeJSON(w, http.StatusOK, h.service.ListAuditLogsFiltered(action, days, limit))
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	_ = json.NewDecoder(r.Body).Decode(&req)

	proposal, err := h.service.ReviewProposal(user.ID, chi.URLParam(r, "id"), "approved", req.Note)
	if err != nil {
		if errors.Is(err, usecase.ErrProposalAlreadyReviewed) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
			return
		}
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	_ = json.NewDecoder(r.Body).Decode(&req)

	proposal, err := h.service.ReviewProposal(user.ID, chi.URLParam(r, "id"), "rejected", req.Note)
	if err != nil {
		if errors.Is(err, usecase.ErrProposalAlreadyReviewed) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": err.Error()})
			return
		}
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
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	cfg, err := h.service.UpdateAuthRateLimitConfig(user.ID, req)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, cfg)
}

// --- Payment Handlers ---

func (h *Handler) CreatePayment(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req domain.CreatePaymentRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if strings.TrimSpace(req.IdempotencyKey) == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "idempotencyKey is required"})
		return
	}

	resp, err := h.service.CreatePayment(user.ID, req)
	if err != nil {
		if errors.Is(err, usecase.ErrIdempotencyConflict) {
			writeJSON(w, http.StatusConflict, resp)
			return
		}
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusCreated, resp)
}

func (h *Handler) PaymentWebhook(w http.ResponseWriter, r *http.Request) {
	var req domain.PaymentWebhookRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20) // 1MB limit
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}

	if err := h.service.ProcessPaymentWebhook(req); err != nil {
		log.Printf("payment webhook error: %v", err)
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

func (h *Handler) GetPayment(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	paymentID := chi.URLParam(r, "id")
	payment, found := h.service.GetPayment(paymentID)
	if !found {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "payment not found"})
		return
	}

	if payment.UserID != user.ID && user.Role != domain.RoleAdmin {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "acceso denegado"})
		return
	}

	writeJSON(w, http.StatusOK, payment)
}

func (h *Handler) CheckRefund(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	paymentID := chi.URLParam(r, "id")
	if paymentID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "payment id is required"})
		return
	}

	eligibility := h.service.CheckRefundEligibility(user.ID, paymentID)
	writeJSON(w, http.StatusOK, eligibility)
}

func (h *Handler) GetPaymentActivitySummary(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	paymentID := chi.URLParam(r, "id")
	if paymentID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "payment id is required"})
		return
	}

	summary, err := h.service.GetPaymentActivitySummary(user.ID, paymentID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, summary)
}

func (h *Handler) ListExpiringSubscriptions(w http.ResponseWriter, _ *http.Request) {
	users := h.service.CheckExpiringPlans()
	writeJSON(w, http.StatusOK, users)
}

// BunnyStatus checks if Bunny CDN credentials are configured server-side.
func (h *Handler) BunnyStatus(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, map[string]bool{"connected": os.Getenv("BUNNY_STORAGE_ACCESS_KEY") != "" && os.Getenv("BUNNY_STORAGE_ZONE") != ""})
}

func writeJSON(w http.ResponseWriter, status int, payload interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

func writeJSONCached(w http.ResponseWriter, status int, payload interface{}, maxAgeSeconds int) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", fmt.Sprintf("public, max-age=%d", maxAgeSeconds))
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

// writeJSONPrivateCached is like writeJSONCached but uses Cache-Control: private,
// preventing browsers and shared proxies from caching user-specific responses.
func writeJSONPrivateCached(w http.ResponseWriter, status int, payload interface{}, maxAgeSeconds int) {
	w.Header().Set("Content-Type", "application/json")
	w.Header().Set("Cache-Control", fmt.Sprintf("private, max-age=%d", maxAgeSeconds))
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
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
	return appEnv == "production" || cookieSecure == "true" || cookieSecure == "1"
}

func setAuthCookie(w http.ResponseWriter, token string, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName(),
		Value:    token,
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
		MaxAge:   24 * 60 * 60,
		Expires:  time.Now().Add(24 * time.Hour),
	})
	// CSRF token cookie (readable by JS for double-submit cookie pattern)
	csrfToken := generateCSRFToken()
	http.SetCookie(w, &http.Cookie{
		Name:     csrfCookieName(),
		Value:    csrfToken,
		Path:     "/",
		HttpOnly: false,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
		MaxAge:   24 * 60 * 60,
	})
}

func clearAuthCookie(w http.ResponseWriter, secure bool) {
	http.SetCookie(w, &http.Cookie{
		Name:     sessionCookieName(),
		Value:    "",
		Path:     "/",
		HttpOnly: true,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
		MaxAge:   -1,
		Expires:  time.Unix(0, 0),
	})
	http.SetCookie(w, &http.Cookie{
		Name:     csrfCookieName(),
		Value:    "",
		Path:     "/",
		HttpOnly: false,
		Secure:   secure,
		SameSite: http.SameSiteStrictMode,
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

func generateCSRFToken() string {
	const charset = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789"
	b := make([]byte, 32)
	for i := range b {
		idx, _ := crand.Int(crand.Reader, big.NewInt(int64(len(charset))))
		b[i] = charset[idx.Int64()]
	}
	return string(b)
}

func sha256OfBytes(data []byte) string {
	h := sha256.Sum256(data)
	return fmt.Sprintf("%x", h)
}

func (h *Handler) ScheduleMentoring(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	userID := user.ID
	sessionID := chi.URLParam(r, "id")

	if err := h.service.ScheduleMentoring(userID, sessionID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"message": "Sesión agendada con éxito"})
}

func (h *Handler) ListMyBookings(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	userID := user.ID
	bookings := h.service.ListMyBookings(userID)
	writeJSON(w, http.StatusOK, bookings)
}

func (h *Handler) AdminGetCosts(w http.ResponseWriter, r *http.Request) {
	writeJSON(w, http.StatusOK, h.service.GetMonthlyCosts())
}

func (h *Handler) AdminUpdateCosts(w http.ResponseWriter, r *http.Request) {
	var req domain.MonthlyCostsConfig
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos invalidos"})
		return
	}
	h.service.UpdateMonthlyCosts(req)
	writeJSON(w, http.StatusOK, h.service.GetMonthlyCosts())
}

func (h *Handler) AdminAnalyticsProxy(w http.ResponseWriter, r *http.Request) {
	plausibleURL := os.Getenv("PLAUSIBLE_URL")
	plausibleKey := os.Getenv("PLAUSIBLE_API_KEY")
	if plausibleURL == "" {
		plausibleURL = "http://host.docker.internal:8000"
	}

	target := plausibleURL + "/api/v1/stats" + strings.TrimPrefix(r.URL.Path, "/api/admin/analytics")
	if r.URL.RawQuery != "" {
		target += "?" + r.URL.RawQuery
	}

	req, err := http.NewRequestWithContext(r.Context(), "GET", target, nil)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "analytics proxy error"})
		return
	}
	if plausibleKey != "" {
		req.Header.Set("Authorization", "Bearer "+plausibleKey)
	}

	resp, err := http.DefaultClient.Do(req)
	if err != nil {
		writeJSON(w, http.StatusBadGateway, map[string]string{"error": "analytics unreachable"})
		return
	}
	defer resp.Body.Close()

	for k, vs := range resp.Header {
		for _, v := range vs {
			w.Header().Add(k, v)
		}
	}
	w.WriteHeader(resp.StatusCode)
	io.Copy(w, resp.Body)
}

func (h *Handler) AdminSyncCatalogCourses(w http.ResponseWriter, r *http.Request) {
	if _, ok := currentUser(r); !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	synced, failed, err := h.service.SyncAllPublishedCourses()
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": err.Error(),
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]interface{}{
		"success": true,
		"synced":  synced,
		"failed":  failed,
		"message": fmt.Sprintf("Sincronizados %d cursos, %d fallidos", synced, failed),
	})
}
