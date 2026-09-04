package http

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
	"strings"
	"time"

	"github.com/go-chi/chi/v5"
	"koko/api/internal/domain"
	"koko/api/internal/nvidia"
	"koko/api/internal/usecase"
)

type LabCatalogResponse struct {
	Challenges       []LabCatalogChallenge `json:"challenges"`
	CanUnlock        bool                  `json:"can_unlock"`
	NextUnlock       *time.Time            `json:"next_unlock,omitempty"`
	DailyLimit       *int                  `json:"daily_limit,omitempty"`
	UnlocksRemaining *int                  `json:"unlocks_remaining,omitempty"`
}

const labProDailyUnlockLimit = 10

type labUnlockAvailability struct {
	canUnlock        bool
	nextUnlock       *time.Time
	dailyLimit       *int
	unlocksRemaining *int
}

func labUnlockStatus(plan domain.Plan, unlocks []domain.UserLabUnlock, now time.Time) labUnlockAvailability {
	status := labUnlockAvailability{canUnlock: true}

	switch plan {
	case domain.PlanBase:
		if len(unlocks) == 0 {
			return status
		}
		lastUnlock := unlocks[len(unlocks)-1].UnlockedAt
		if now.Before(lastUnlock.Add(24 * time.Hour)) {
			nextUnlock := lastUnlock.Add(24 * time.Hour)
			status.canUnlock = false
			status.nextUnlock = &nextUnlock
		}
	case domain.PlanPro:
		bogota, err := time.LoadLocation("America/Bogota")
		if err != nil {
			bogota = time.FixedZone("COT", -5*60*60)
		}
		localNow := now.In(bogota)
		dayStart := time.Date(localNow.Year(), localNow.Month(), localNow.Day(), 0, 0, 0, 0, bogota)
		unlocksToday := 0
		for _, unlock := range unlocks {
			if !unlock.UnlockedAt.Before(dayStart) {
				unlocksToday++
			}
		}
		remaining := max(0, labProDailyUnlockLimit-unlocksToday)
		limit := labProDailyUnlockLimit
		status.dailyLimit = &limit
		status.unlocksRemaining = &remaining
		if remaining == 0 {
			nextUnlock := dayStart.AddDate(0, 0, 1)
			status.canUnlock = false
			status.nextUnlock = &nextUnlock
		}
	}

	return status
}

// LabCatalogChallenge intentionally omits solution and validation fields. Those
// artifacts belong to the execution service and must never reach the browser.
type LabCatalogChallenge struct {
	ID          string                `json:"id"`
	Title       string                `json:"title"`
	Topic       string                `json:"topic"`
	Difficulty  string                `json:"difficulty"`
	Summary     string                `json:"summary"`
	Prompt      string                `json:"prompt,omitempty"`
	StarterCode string                `json:"starter_code,omitempty"`
	InputFiles  []domain.LabInputFile `json:"input_files,omitempty"`
	Unlocked    bool                  `json:"unlocked"`
}

func labPromptSummary(prompt string) string {
	var parts []string
	inCodeBlock := false
	for _, rawLine := range strings.Split(strings.ReplaceAll(prompt, "\r", ""), "\n") {
		line := strings.TrimSpace(rawLine)
		if strings.HasPrefix(line, "```") {
			inCodeBlock = !inCodeBlock
			continue
		}
		if line == "" || inCodeBlock || strings.HasPrefix(line, "#") || strings.HasPrefix(line, "-") || strings.HasPrefix(line, "*") || strings.HasPrefix(line, "|") {
			continue
		}
		parts = append(parts, line)
	}
	summary := strings.NewReplacer("**", "", "`", "", "$", "", "\\pi", "π", "\\times", "×").Replace(strings.Join(parts, " "))
	summary = strings.Join(strings.Fields(summary), " ")
	if summary == "" {
		return "Desbloquea el parcial para consultar el enunciado completo."
	}
	if len([]rune(summary)) > 220 {
		return string([]rune(summary)[:217]) + "…"
	}
	return summary
}

func (h *Handler) GetLabCatalog(w http.ResponseWriter, r *http.Request) {
	uCtx := r.Context().Value(userContextKey)
	if uCtx == nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "No autorizado"})
		return
	}
	user := uCtx.(domain.User)
	// The full statement is subscriber-only material. Do not let browsers or
	// intermediary caches persist it after the authenticated response.
	w.Header().Set("Cache-Control", "private, no-store")
	w.Header().Set("Pragma", "no-cache")

	catalog := h.service.GetLabCatalog()
	unlocks := h.service.GetUserLabUnlocks(user.ID)
	unlockedIDs := make(map[string]bool, len(unlocks))
	for _, unlock := range unlocks {
		unlockedIDs[unlock.ChallengeID] = true
	}

	unlockStatus := labUnlockStatus(user.Plan, unlocks, time.Now())

	challenges := make([]LabCatalogChallenge, 0, len(catalog))
	for _, challenge := range catalog {
		publicChallenge := LabCatalogChallenge{
			ID: challenge.ID, Title: challenge.Title, Topic: challenge.Topic,
			Difficulty: challenge.Difficulty, Summary: labPromptSummary(challenge.Prompt),
			Unlocked: unlockedIDs[challenge.ID],
		}
		if publicChallenge.Unlocked {
			publicChallenge.Prompt = challenge.Prompt
			publicChallenge.StarterCode = challenge.StarterCode
			publicChallenge.InputFiles = challenge.InputFiles
		}
		challenges = append(challenges, publicChallenge)
	}

	resp := LabCatalogResponse{
		Challenges:       challenges,
		CanUnlock:        unlockStatus.canUnlock,
		NextUnlock:       unlockStatus.nextUnlock,
		DailyLimit:       unlockStatus.dailyLimit,
		UnlocksRemaining: unlockStatus.unlocksRemaining,
	}
	writeJSON(w, http.StatusOK, resp)
}

func (h *Handler) UnlockLabChallenge(w http.ResponseWriter, r *http.Request) {
	uCtx := r.Context().Value(userContextKey)
	if uCtx == nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "No autorizado"})
		return
	}
	user := uCtx.(domain.User)

	challengeID := chi.URLParam(r, "id")
	if challengeID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "ID requerido"})
		return
	}

	catalog := h.service.GetLabCatalog()
	found := false
	for _, challenge := range catalog {
		if challenge.ID == challengeID {
			found = true
			break
		}
	}
	if !found {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Parcial no encontrado"})
		return
	}

	unlocks := h.service.GetUserLabUnlocks(user.ID)
	for _, unlock := range unlocks {
		if unlock.ChallengeID == challengeID {
			// Reopening an unlocked partial never consumes a new plan quota.
			writeJSON(w, http.StatusOK, map[string]string{"status": "already_unlocked"})
			return
		}
	}

	unlockStatus := labUnlockStatus(user.Plan, unlocks, time.Now())
	if !unlockStatus.canUnlock {
		if user.Plan == domain.PlanPro {
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "Alcanzaste los 10 parciales de hoy. El cupo se renueva a las 00:00."})
			return
		}
		writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": "Debes esperar 24 horas desde tu último desbloqueo"})
		return
	}

	unlock := domain.UserLabUnlock{
		UserID:       user.ID,
		ChallengeID:  challengeID,
		UnlockedAt:   time.Now(),
		PlanAtUnlock: string(user.Plan),
	}

	if err := h.service.SaveUserLabUnlock(unlock); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Error al desbloquear el parcial"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "unlocked"})
}

func (h *Handler) ExecuteLabChallenge(w http.ResponseWriter, r *http.Request) {
	uCtx := r.Context().Value(userContextKey)
	if uCtx == nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "No autorizado"})
		return
	}
	user := uCtx.(domain.User)

	challengeID := chi.URLParam(r, "id")
	if challengeID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "ID de parcial requerido"})
		return
	}

	var req struct {
		Code     string `json:"code"`
		Language string `json:"language"`
		Stdin    string `json:"stdin"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Payload invalido"})
		return
	}

	// Fetch validation script from catalog
	catalog := h.service.GetLabCatalog()
	var challenge *domain.LabChallenge
	for _, c := range catalog {
		if c.ID == challengeID {
			challenge = &c
			break
		}
	}
	if challenge == nil {
		writeJSON(w, http.StatusNotFound, map[string]string{"error": "Parcial no encontrado"})
		return
	}

	// Verify access
	unlocks := h.service.GetUserLabUnlocks(user.ID)
	hasAccess := false
	for _, u := range unlocks {
		if u.ChallengeID == challengeID {
			hasAccess = true
			break
		}
	}
	if !hasAccess {
		writeJSON(w, http.StatusForbidden, map[string]string{"error": "Debes desbloquear este parcial primero"})
		return
	}

	// Execute with validation script
	script := challenge.ValidationScript
	if challenge.EvaluationType == "test_cases" {
		script = "#!/bin/bash\n"
		if req.Language == "c" {
			script += "gcc -o /tmp/bin /tmp/main.c 2> /tmp/err\nif [ $? -ne 0 ]; then cat /tmp/err; exit 1; fi\n"
			for i, tc := range challenge.TestCases {
				script += fmt.Sprintf("echo '--- Test %d ---'\n", i+1)
				script += fmt.Sprintf("RES=$(echo '%s' | /tmp/bin)\n", tc.Input)
				script += fmt.Sprintf("if [ \"$RES\" != '%s' ]; then echo 'Fallo esperado: %s, pero obtuve:'; echo \"$RES\"; exit 1; fi\n", tc.ExpectedOutput, tc.ExpectedOutput)
			}
			script += "echo 'Todos los test cases pasaron.'\nexit 0"
		}
	}

	res, err := h.service.ExecuteLab(req.Language, script, req.Code, req.Stdin)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, res)
}

func (h *Handler) GetLabHint(w http.ResponseWriter, r *http.Request) {
	uCtx := r.Context().Value(userContextKey)
	if uCtx == nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "No autorizado"})
		return
	}
	user := uCtx.(domain.User)

	challengeID := chi.URLParam(r, "id")
	if challengeID == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "ID de parcial requerido"})
		return
	}

	var req struct {
		Code       string `json:"code"`
		LastOutput string `json:"last_output"`
	}
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil && err != io.EOF {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Payload invalido"})
		return
	}

	hint, err := h.service.GetLabHint(r.Context(), user.ID, challengeID, req.Code, req.LastOutput)
	if err != nil {
		if errors.Is(err, usecase.ErrChallengeNotUnlocked) {
			writeJSON(w, http.StatusForbidden, map[string]string{"error": err.Error()})
			return
		}
		if errors.Is(err, usecase.ErrChallengeNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": err.Error()})
			return
		}
		var cooldownErr *nvidia.CooldownError
		if errors.As(err, &cooldownErr) || strings.Contains(err.Error(), "espera") {
			writeJSON(w, http.StatusTooManyRequests, map[string]string{"error": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"hint": hint})
}

func (h *Handler) AdminUpdateLabCatalog(w http.ResponseWriter, r *http.Request) {
	var payload []domain.LabChallenge
	if err := json.NewDecoder(r.Body).Decode(&payload); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "Payload invalido"})
		return
	}

	if err := h.service.SaveLabCatalog(payload); err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Error al guardar catalogo"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}
