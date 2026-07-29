package http

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"

	"koko/api/internal/ai"
	"koko/api/internal/domain"
)

// AIChat handles POST /api/ai/chat
func (h *Handler) AIChat(w http.ResponseWriter, r *http.Request) {
	userID := GetUserID(r)
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autenticado"})
		return
	}

	var req ai.ChatRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<18) // 256KB
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "JSON invalido"})
		return
	}

	req.Message = strings.TrimSpace(req.Message)
	if req.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "mensaje requerido"})
		return
	}

	resp, err := h.service.AIService.Chat(userID, req)
	if err != nil {
		log.Printf("AI chat error for user %s: %v", userID, err)
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "error al procesar el mensaje: " + err.Error()})
		return
	}

	// Auto-save multiple courses to catalog
	if len(resp.Courses) > 0 {
		username := GetUsername(r)
		saved, saveErr := h.saveAICoursesToCatalog(userID, username, resp.Courses)
		if saveErr != nil {
			log.Printf("AI course auto-save error for user %s: %v", userID, saveErr)
		}
		// Return only the reply; courses are already saved
		writeJSON(w, http.StatusOK, map[string]interface{}{
			"reply":           fmt.Sprintf("%s\n\n%d cursos guardados en el catalogo.", resp.Reply, saved),
			"suggestedAction": "refresh_catalog",
		})
		return
	}

	writeJSON(w, http.StatusOK, resp)
}

// AIChatStream handles POST /api/ai/chat/stream (SSE).
func (h *Handler) AIChatStream(w http.ResponseWriter, r *http.Request) {
	userID := GetUserID(r)
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autenticado"})
		return
	}

	var req ai.ChatRequest
	r.Body = http.MaxBytesReader(w, r.Body, 1<<18)
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "JSON invalido"})
		return
	}

	req.Message = strings.TrimSpace(req.Message)
	if req.Message == "" {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "mensaje requerido"})
		return
	}

	// SSE headers
	w.Header().Set("Content-Type", "text/event-stream")
	w.Header().Set("Cache-Control", "no-cache")
	w.Header().Set("Connection", "keep-alive")
	w.Header().Set("X-Accel-Buffering", "no")

	flusher, ok := w.(http.Flusher)
	if !ok {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "streaming no soportado"})
		return
	}

	ch, err := h.service.AIService.ChatStream(userID, req)
	if err != nil {
		fmt.Fprintf(w, "event: error\ndata: {\"error\": \"%s\"}\n\n", err.Error())
		flusher.Flush()
		return
	}

	keepalive := time.NewTicker(15 * time.Second)
	defer keepalive.Stop()

	for {
		select {
		case evt, ok := <-ch:
			if !ok {
				return // channel closed, stream done
			}
			data, _ := json.Marshal(evt)
			fmt.Fprintf(w, "event: %s\ndata: %s\n\n", evt.Type, data)
			flusher.Flush()
		case <-keepalive.C:
			fmt.Fprintf(w, ": keepalive\n\n")
			flusher.Flush()
		}
	}
}

// AIUploadPDF handles POST /api/ai/upload-pdf
func (h *Handler) AIUploadPDF(w http.ResponseWriter, r *http.Request) {
	userID := GetUserID(r)
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autenticado"})
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, 25<<20) // 25MB
	if err := r.ParseMultipartForm(25 << 20); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "archivo demasiado grande (max 25MB)"})
		return
	}

	file, header, err := r.FormFile("file")
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "archivo no encontrado en el formulario"})
		return
	}
	defer file.Close()

	filename := strings.ToLower(header.Filename)
	if !strings.HasSuffix(filename, ".md") && !strings.HasSuffix(filename, ".markdown") {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "solo se aceptan archivos Markdown (.md)"})
		return
	}

	fileBytes, err := io.ReadAll(file)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "error al leer el archivo"})
		return
	}

	text := string(fileBytes)

	if len(strings.TrimSpace(text)) == 0 {
		writeJSON(w, http.StatusUnprocessableEntity, map[string]string{"error": "el archivo Markdown está vacío."})
		return
	}

	resp := h.service.AIService.UploadPDF(userID, header.Filename, text)
	writeJSON(w, http.StatusOK, resp)
}

// AIResetSession handles POST /api/ai/session/reset
func (h *Handler) AIResetSession(w http.ResponseWriter, r *http.Request) {
	userID := GetUserID(r)
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autenticado"})
		return
	}
	h.service.AIService.ResetSession(userID)
	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// AIGetSession handles GET /api/ai/session
func (h *Handler) AIGetSession(w http.ResponseWriter, r *http.Request) {
	userID := GetUserID(r)
	if userID == "" {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "no autenticado"})
		return
	}
	ses := h.service.AIService.GetSession(userID)
	if ses == nil {
		writeJSON(w, http.StatusOK, map[string]interface{}{"session": nil})
		return
	}
	writeJSON(w, http.StatusOK, map[string]interface{}{"session": ses})
}

// GetUserID extracts the authenticated user ID from the context.
func GetUserID(r *http.Request) string {
	if user, ok := r.Context().Value(userContextKey).(domain.User); ok {
		return user.ID
	}
	return ""
}

// GetUsername extracts the authenticated username from the context.
func GetUsername(r *http.Request) string {
	if user, ok := r.Context().Value(userContextKey).(domain.User); ok {
		return user.Username
	}
	return ""
}

// saveAICoursesToCatalog appends AI-generated courses to the content catalog.
func (h *Handler) saveAICoursesToCatalog(userID string, username string, courses []json.RawMessage) (int, error) {
	// Get existing catalog
	existingJSON, _ := h.service.GetContentCatalog()
	var existing []json.RawMessage
	if len(existingJSON) > 0 {
		if err := json.Unmarshal(existingJSON, &existing); err != nil {
			existing = []json.RawMessage{}
		}
	}

	domains := map[string]bool{}
	saved := 0
	for _, c := range courses {
		var course map[string]interface{}
		if err := json.Unmarshal(c, &course); err != nil {
			continue
		}
		course["id"] = fmt.Sprintf("ai-%d-%s", time.Now().UnixNano()+int64(saved), randomHex(6))
		course["status"] = "draft"
		course["createdAt"] = time.Now().UTC().Format(time.RFC3339)
		course["createdBy"] = username
		course["coMonitors"] = ""
		if d, ok := course["domain"].(string); ok && d != "" {
			domains[d] = true
		}
		enriched, err := json.Marshal(course)
		if err != nil {
			continue
		}
		existing = append(existing, enriched)
		saved++
	}

	if saved == 0 {
		return 0, fmt.Errorf("no valid courses to save")
	}

	updated, err := json.Marshal(existing)
	if err != nil {
		return 0, err
	}

	if err := h.service.ReplaceContentCatalog(userID, updated); err != nil {
		return 0, err
	}

	// Ensure learning paths exist for each domain
	ensureLearningPaths(h, userID, domains)

	return saved, nil
}

func ensureLearningPaths(h *Handler, userID string, domains map[string]bool) {
	existingLPs, _ := h.service.ListLearningPaths(0, 1000)
	existingDomains := map[string]bool{}
	for _, lp := range existingLPs {
		existingDomains[lp.Domain] = true
	}

	domainNames := map[string]string{
		"operating-systems": "Sistemas Operativos",
		"compilers":         "Compiladores",
		"ai":                "Inteligencia Artificial",
		"data-structures":   "Estructuras de Datos",
		"networks":          "Redes",
		"databases":         "Bases de Datos",
		"cybersecurity":     "Ciberseguridad",
		"other":             "Otros",
	}

	for d := range domains {
		if existingDomains[d] {
			continue
		}
		title := domainNames[d]
		if title == "" {
			title = d
		}
		lp := domain.LearningPath{
			ID:          fmt.Sprintf("lp-%s", d),
			Slug:        d,
			Domain:      d,
			Title:       title,
			Description: fmt.Sprintf("Ruta de aprendizaje para %s", title),
			Level:       "beginner",
			ModuleIDs:   []string{},
		}
		h.service.UpsertLearningPath(userID, lp)
	}
}

func randomHex(n int) string {
	b := make([]byte, n)
	for i := range b {
		b[i] = "0123456789abcdef"[i%16]
	}
	// Mix in nanosecond component for uniqueness
	ns := time.Now().UnixNano()
	for i := 0; i < n && i < 8; i++ {
		b[n-1-i] = "0123456789abcdef"[(ns>>(i*4))&0xf]
	}
	return string(b)
}
