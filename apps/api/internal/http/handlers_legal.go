package http

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"net/http"
	"os"
	"strings"

	"koko/api/internal/domain"
)

func legalAcceptanceInput(r *http.Request, termsVersion, privacyVersion, birthDate, source string) domain.LegalAcceptanceInput {
	evidence := strings.TrimSpace(os.Getenv("JWT_SECRET")) + "|" + strings.TrimSpace(r.RemoteAddr)
	digest := sha256.Sum256([]byte(evidence))
	return domain.LegalAcceptanceInput{
		TermsVersion:   strings.TrimSpace(termsVersion),
		PrivacyVersion: strings.TrimSpace(privacyVersion),
		BirthDate:      strings.TrimSpace(birthDate),
		Source:         source,
		IPHash:         hex.EncodeToString(digest[:]),
		UserAgent:      strings.TrimSpace(r.UserAgent()),
	}
}

func (h *Handler) ListLegalDocuments(w http.ResponseWriter, _ *http.Request) {
	writeJSON(w, http.StatusOK, map[string]interface{}{"documents": h.service.ListPublishedLegalDocuments()})
}

func (h *Handler) LegalAcceptanceStatus(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{
		"documents":         h.service.ListPublishedLegalDocuments(),
		"requiredDocuments": h.service.RequiredLegalDocuments(user.ID),
	})
}

func (h *Handler) AcceptLegalDocuments(w http.ResponseWriter, r *http.Request) {
	user, ok := currentUser(r)
	if !ok {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autorizado"})
		return
	}

	var req struct {
		TermsVersion   string `json:"termsVersion"`
		PrivacyVersion string `json:"privacyVersion"`
	}
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "datos inválidos"})
		return
	}
	if err := h.service.AcceptCurrentLegalDocuments(user.ID, legalAcceptanceInput(r, req.TermsVersion, req.PrivacyVersion, "", "reacceptance")); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]string{"status": "accepted"})
}
