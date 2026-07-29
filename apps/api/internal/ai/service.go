package ai

import (
	"bufio"
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net/http"
	"strings"
	"time"
)

const (
	nvidiaBaseURL     = "https://integrate.api.nvidia.com/v1"
	defaultModel      = "nvidia/llama-3.3-nemotron-super-49b-v1"
	defaultMaxTokens  = 16384
	defaultTemperature = 0.3
)

// AIService orchestrates calls to the NVIDIA NIM API.
type AIService struct {
	apiKey       string
	model        string
	httpClient   *http.Client
	streamClient *http.Client
	sessions     *SessionStore
}

// NewAIService creates a new AI service instance.
func NewAIService(apiKey, model string) *AIService {
	if model == "" {
		model = defaultModel
	}
	return &AIService{
		apiKey: apiKey,
		model:  model,
		httpClient: &http.Client{Timeout: 5 * time.Minute},
		streamClient: &http.Client{
			Timeout: 0,
			Transport: &http.Transport{
				ResponseHeaderTimeout: 120 * time.Second,
				IdleConnTimeout:       90 * time.Second,
			},
		},
		sessions: NewSessionStore(24 * time.Hour),
	}
}

// Sessions returns the session store.
func (s *AIService) Sessions() *SessionStore {
	return s.sessions
}

// nvidiaChatRequest matches the OpenAI chat completions format.
type nvidiaChatRequest struct {
	Model       string          `json:"model"`
	Messages    []nvidiaMessage `json:"messages"`
	MaxTokens   int             `json:"max_tokens"`
	Temperature float64         `json:"temperature"`
	TopP        float64         `json:"top_p"`
}

type nvidiaMessage struct {
	Role    string `json:"role"`
	Content string `json:"content"`
}

type nvidiaChatResponse struct {
	Choices []struct {
		Message struct {
			Content string `json:"content"`
		} `json:"message"`
	} `json:"choices"`
	Error *struct {
		Message string `json:"message"`
		Code    string `json:"code"`
	} `json:"error,omitempty"`
}

// Chat sends a message to the NVIDIA API and returns the response with optional course JSON.
func (s *AIService) Chat(userID string, req ChatRequest) (*ChatResponse, error) {
	ses := s.sessions.Get(userID)
	if ses == nil {
		ses = &Session{UserID: userID, Mode: req.Mode}
	}
	ses.Mode = req.Mode

	// Store the course JSON if provided (for edit mode)
	if len(req.Course) > 0 {
		ses.CourseJSON = req.Course
	}

	var messages []Message
	var parsedClasses []map[string]interface{}
	isHybrid := false
	isHybridEdit := false
	var hybridEditCourse json.RawMessage

	if ses.PDFText != "" && (req.Mode == ModeCreate || req.Mode == ModeEdit) {
		classes, err := ParseMarkdownCourse(ses.PDFText)
		if err == nil {
			parsedClasses = classes

			if req.Mode == ModeEdit {
				var existingCourse map[string]interface{}
				if err := json.Unmarshal(ses.CourseJSON, &existingCourse); err == nil {
					existingClasses, _ := existingCourse["classes"].([]interface{})
					for _, c := range parsedClasses {
						existingClasses = append(existingClasses, c)
					}
					existingCourse["classes"] = existingClasses
					b, _ := json.Marshal(existingCourse)
					ses.CourseJSON = b
					hybridEditCourse = b
				}
				ses.PDFText = "" // Consume PDF
				isHybridEdit = true
			} else {
				headers := GenerateMetadataPrompt(ses.PDFText)
				messages = BuildHybridCreatePrompt(headers, req.Message, ses.Messages)
				isHybrid = true
			}
		}
	}

	// Hybrid edit: skip AI, return merged course directly
	if isHybridEdit {
		resp := &ChatResponse{
			Course:          hybridEditCourse,
			Reply:           "Clases agregadas desde el archivo.",
			SuggestedAction: "update_catalog",
		}
		ses.Messages = append(ses.Messages, Message{Role: "user", Content: req.Message})
		ses.Messages = append(ses.Messages, Message{Role: "assistant", Content: "Archivo procesado. Las clases fueron agregadas al curso."})
		if req.CourseID != "" { ses.CourseID = req.CourseID }
		if req.LearningPath != "" { ses.LearningPath = req.LearningPath }
		s.sessions.Set(userID, ses)
		return resp, nil
	}

	if !isHybrid {
		switch req.Mode {
		case ModeCreate:
			messages = BuildCreatePrompt(ses.PDFText, req.Message, ses.Messages)
		case ModeEdit:
			messages = BuildEditPrompt(ses.CourseJSON, ses.PDFText, req.Message, ses.Messages)
		default:
			messages = BuildChatPrompt(req.Message, ses.Messages)
		}
	}

	reply, err := s.callNVIDIA(messages)
	if err != nil {
		return nil, err
	}

	// Try to parse structured JSON from the reply
	resp := &ChatResponse{}

	if isHybrid {
		toolCalls := parseTextToolCalls(reply)
		for _, tc := range toolCalls {
			if tc.Function.Name == "set_course_metadata" {
				var params map[string]interface{}
				if err := json.Unmarshal([]byte(tc.Function.Arguments), &params); err == nil {
					params["classes"] = parsedClasses
					b, _ := json.Marshal(params)
					resp.Course = b
					resp.SuggestedAction = "update_catalog"
					ses.CourseJSON = b
					ses.PDFText = "" // Clear the PDF text so we don't re-parse on next edit
					break
				}
			}
		}
		if len(resp.Course) == 0 {
			resp.Reply = "Hubo un error al extraer los metadatos. Intenta de nuevo."
		} else {
			resp.Reply = "El curso ha sido generado exitosamente."
		}
	} else if req.Mode == ModeEdit {
		if courseJSON, textReply := extractCourseJSON(reply); courseJSON != nil {
			resp.Course = courseJSON
			resp.Reply = textReply
			resp.SuggestedAction = "update_catalog"
			ses.CourseJSON = courseJSON
		} else if coursesJSON, textReply := extractCoursesJSON(reply); len(coursesJSON) > 0 {
			resp.Courses = coursesJSON
			resp.Reply = textReply
			resp.SuggestedAction = "update_catalog"
		} else {
			resp.Reply = reply
			// Ensure the updated course is sent back even if LLM didn't output JSON tools
			if len(ses.CourseJSON) > 0 {
				resp.Course = ses.CourseJSON
				resp.SuggestedAction = "update_catalog"
			}
		}
	} else {
		if coursesJSON, textReply := extractCoursesJSON(reply); len(coursesJSON) > 0 {
			resp.Courses = coursesJSON
			resp.Reply = textReply
			resp.SuggestedAction = "update_catalog"
		} else if courseJSON, textReply := extractCourseJSON(reply); courseJSON != nil {
			resp.Course = courseJSON
			resp.Reply = textReply
			resp.SuggestedAction = "update_catalog"
			ses.CourseJSON = courseJSON
		} else {
			resp.Reply = reply
		}
	}

	// Update session
	ses.Messages = append(ses.Messages, Message{Role: "user", Content: req.Message})
	ses.Messages = append(ses.Messages, Message{Role: "assistant", Content: reply})
	if req.CourseID != "" {
		ses.CourseID = req.CourseID
	}
	if req.LearningPath != "" {
		ses.LearningPath = req.LearningPath
	}
	s.sessions.Set(userID, ses)

	return resp, nil
}

func (s *AIService) ChatStream(userID string, req ChatRequest) (<-chan StreamEvent, error) {
	ses := s.sessions.Get(userID)
	if ses == nil {
		ses = &Session{UserID: userID, Mode: req.Mode}
	}
	ses.Mode = req.Mode

	if len(req.Course) > 0 {
		ses.CourseJSON = req.Course
	}

	var messages []Message
	var parsedClasses []map[string]interface{}
	isHybrid := false

	// Track whether we should skip AI call (edit mode with parsed markdown)
	isHybridEdit := false
	var hybridEditCourse json.RawMessage

	if ses.PDFText != "" && (req.Mode == ModeCreate || req.Mode == ModeEdit) {
		classes, err := ParseMarkdownCourse(ses.PDFText)
		if err == nil {
			parsedClasses = classes

			if req.Mode == ModeEdit {
				var existingCourse map[string]interface{}
				if err := json.Unmarshal(ses.CourseJSON, &existingCourse); err == nil {
					existingClasses, _ := existingCourse["classes"].([]interface{})
					for _, c := range parsedClasses {
						existingClasses = append(existingClasses, c)
					}
					existingCourse["classes"] = existingClasses
					b, _ := json.Marshal(existingCourse)
					ses.CourseJSON = b
					hybridEditCourse = b
				}
				ses.PDFText = "" // Consume PDF
				isHybridEdit = true // Skip AI, emit course directly
			} else {
				headers := GenerateMetadataPrompt(ses.PDFText)
				messages = BuildHybridCreatePrompt(headers, req.Message, ses.Messages)
				isHybrid = true
			}
		}
	}

	if !isHybrid && !isHybridEdit {
		switch req.Mode {
		case ModeCreate:
			messages = BuildCreatePrompt(ses.PDFText, req.Message, ses.Messages)
		case ModeEdit:
			messages = BuildEditPrompt(ses.CourseJSON, ses.PDFText, req.Message, ses.Messages)
		default:
			messages = BuildChatPrompt(req.Message, ses.Messages)
		}
	}

	ch := make(chan StreamEvent, 64)
	go func() {
		defer close(ch)

		// Hybrid edit: markdown parsed + merged, emit course directly — no AI call
		if isHybridEdit {
			ch <- StreamEvent{Type: "course", Course: hybridEditCourse, Content: "Clases agregadas desde el archivo."}
			ses.Messages = append(ses.Messages, Message{Role: "user", Content: req.Message})
			ses.Messages = append(ses.Messages, Message{Role: "assistant", Content: "Archivo procesado. Las clases fueron agregadas al curso."})
			if req.CourseID != "" { ses.CourseID = req.CourseID }
			if req.LearningPath != "" { ses.LearningPath = req.LearningPath }
			s.sessions.Set(userID, ses)
			ch <- StreamEvent{Type: "done"}
			return
		}

		const maxIterations = 8
		for iter := 0; iter < maxIterations; iter++ {
			fullReply, err := s.callNVIDIAStream(messages, ch)
			if err != nil {
				ch <- StreamEvent{Type: "error", Error: err.Error()}
				return
			}

			// Parse simulated tool calls from the text output
			toolCalls := parseTextToolCalls(fullReply)

			if isHybrid && len(toolCalls) > 0 {
				log.Printf("[agent-loop] Hybrid flow tool calls found: %d", len(toolCalls))
				var courseMap map[string]interface{}
				for _, tc := range toolCalls {
					if tc.Function.Name == "set_course_metadata" {
						if err := json.Unmarshal([]byte(tc.Function.Arguments), &courseMap); err == nil {
							courseMap["classes"] = parsedClasses
							b, _ := json.Marshal(courseMap)
							ses.CourseJSON = b
							ses.PDFText = "" // Consume PDF so we don't re-parse on conversational edits
							ch <- StreamEvent{Type: "course", Course: b, Content: "El curso ha sido generado exitosamente."}
							break
						}
					}
				}
				if courseMap == nil {
					ch <- StreamEvent{Type: "error", Error: "No se pudieron extraer los metadatos."}
				}
				
				ses.Messages = append(ses.Messages, Message{Role: "user", Content: req.Message})
				ses.Messages = append(ses.Messages, Message{Role: "assistant", Content: fullReply})
				s.sessions.Set(userID, ses)
				ch <- StreamEvent{Type: "done"}
				return
			}

			if len(toolCalls) > 0 {
				log.Printf("[agent-loop] Iteration %d: found %d tool calls", iter, len(toolCalls))
				for _, tc := range toolCalls {
					ch <- StreamEvent{Type: "content", Content: fmt.Sprintf("\n🔧 Ejecutando **%s**...\n", tc.Function.Name)}
					resultJSON := executeTool(ses, tc)
					log.Printf("[agent-loop] Tool %s result: %s", tc.Function.Name, resultJSON)
				}
				// Add the assistant reply + a system nudge to continue
				messages = append(messages, Message{Role: "assistant", Content: fullReply})
				messages = append(messages, Message{Role: "user", Content: "Herramientas ejecutadas exitosamente. El curso se ha actualizado en memoria. Continúa con las siguientes clases o actividades que falten. Si ya terminaste, responde con un resumen de lo que hiciste."})
				continue
			}

			// No tool calls — LLM is done
			if req.Mode == ModeEdit {
				// Try JSON extraction fallback (in case old-style output)
				if courseJSON, textReply := extractCourseJSON(fullReply); courseJSON != nil {
					ses.CourseJSON = courseJSON
					ch <- StreamEvent{Type: "course", Course: courseJSON, Content: textReply}
				} else if coursesJSON, textReply := extractCoursesJSON(fullReply); len(coursesJSON) > 0 {
					ch <- StreamEvent{Type: "courses", Courses: coursesJSON, Content: textReply}
				} else if len(ses.CourseJSON) > 0 {
					// Tools were used across iterations or backend parsed classes; emit the accumulated course
					ch <- StreamEvent{Type: "course", Course: ses.CourseJSON, Content: fullReply}
				}
			} else if req.Mode == ModeCreate {
				if courseJSON, textReply := extractCourseJSON(fullReply); courseJSON != nil {
					ses.CourseJSON = courseJSON
					ch <- StreamEvent{Type: "course", Course: courseJSON, Content: textReply}
				} else if coursesJSON, textReply := extractCoursesJSON(fullReply); len(coursesJSON) > 0 {
					ch <- StreamEvent{Type: "courses", Courses: coursesJSON, Content: textReply}
				}
			}

			ses.Messages = append(ses.Messages, Message{Role: "user", Content: req.Message})
			ses.Messages = append(ses.Messages, Message{Role: "assistant", Content: fullReply})
			if req.CourseID != "" {
				ses.CourseID = req.CourseID
			}
			if req.LearningPath != "" {
				ses.LearningPath = req.LearningPath
			}
			s.sessions.Set(userID, ses)

			ch <- StreamEvent{Type: "done"}
			return
		}

		// If we exhausted iterations, emit whatever we have
		if len(ses.CourseJSON) > 0 {
			ch <- StreamEvent{Type: "courses", Courses: []json.RawMessage{ses.CourseJSON}, Content: "Se alcanzó el límite de iteraciones del agente."}
		}
		ch <- StreamEvent{Type: "done"}
	}()

	return ch, nil
}

// callNVIDIAStream sends a streaming request to the NVIDIA NIM API.
// It writes parsed content chunks to the provided channel.
func (s *AIService) callNVIDIAStream(messages []Message, ch chan<- StreamEvent) (string, error) {
	if s.apiKey == "" {
		return "", fmt.Errorf("Falta configurar NVIDIA_API_KEY en el archivo .env")
	}

	nvidiaMsgs := make([]nvidiaMessage, len(messages))
	for i, m := range messages {
		nvidiaMsgs[i] = nvidiaMessage{Role: m.Role, Content: m.Content}
	}

	body := map[string]interface{}{
		"model":       s.model,
		"messages":    nvidiaMsgs,
		"max_tokens":  defaultMaxTokens,
		"temperature": defaultTemperature,
		"top_p":       0.9,
		"stream":      true,
	}

	jsonBody, err := json.Marshal(body)
	if err != nil {
		return "", fmt.Errorf("marshal request: %w", err)
	}

	url := nvidiaBaseURL + "/chat/completions"
	httpReq, err := http.NewRequest("POST", url, bytes.NewReader(jsonBody))
	if err != nil {
		return "", fmt.Errorf("create request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+s.apiKey)
	httpReq.Header.Set("Accept", "text/event-stream")

	resp, err := s.streamClient.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("nvidia api call: %w", err)
	}
	defer resp.Body.Close()

	if resp.StatusCode != http.StatusOK {
		respBody, _ := io.ReadAll(resp.Body)
		log.Printf("NVIDIA API error (status %d): %s", resp.StatusCode, string(respBody))
		return "", fmt.Errorf("nvidia api returned status %d", resp.StatusCode)
	}

	var fullReply strings.Builder
	scanner := bufio.NewScanner(resp.Body)
	scanner.Buffer(make([]byte, 64*1024), 2*1024*1024)

	for scanner.Scan() {
		line := scanner.Text()
		if !strings.HasPrefix(line, "data: ") {
			continue
		}

		data := strings.TrimPrefix(line, "data: ")
		if data == "[DONE]" {
			break
		}

		var chunk struct {
			Choices []struct {
				Delta struct {
					Content string `json:"content"`
				} `json:"delta"`
				FinishReason string `json:"finish_reason"`
			} `json:"choices"`
		}
		if err := json.Unmarshal([]byte(data), &chunk); err != nil {
			continue
		}

		for _, choice := range chunk.Choices {
			if choice.Delta.Content != "" {
				fullReply.WriteString(choice.Delta.Content)
				currentText := fullReply.String()
				event := classifyStreamChunk(currentText, choice.Delta.Content)
				ch <- event
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return fullReply.String(), fmt.Errorf("read stream: %w", err)
	}

	return fullReply.String(), nil
}

// classifyStreamChunk determines if new content is inside <thinking> or <output> blocks.
func classifyStreamChunk(fullText string, chunk string) StreamEvent {
	lastThinkOpen := strings.LastIndex(fullText, "<thinking>")
	lastThinkClose := strings.LastIndex(fullText, "</thinking>")
	lastOutputOpen := strings.LastIndex(fullText, "<output>")
	lastOutputClose := strings.LastIndex(fullText, "</output>")

	if lastThinkOpen > lastThinkClose {
		return StreamEvent{Type: "thinking", Content: chunk}
	}
	if lastOutputOpen > lastOutputClose {
		return StreamEvent{Type: "output", Content: chunk}
	}
	return StreamEvent{Type: "content", Content: chunk}
}

// UploadPDF stores extracted PDF text in the user's session.
func (s *AIService) UploadPDF(userID string, filename string, text string) *UploadPDFResponse {
	ses := s.sessions.Get(userID)
	if ses == nil {
		ses = &Session{UserID: userID, Mode: ModeCreate}
	}
	ses.PDFText = text
	ses.PDFName = filename
	ses.Mode = ModeCreate
	s.sessions.Set(userID, ses)

	preview := truncateText(text, 500)
	charCount := len([]rune(text))
	pageCount := estimatePages(text)

	return &UploadPDFResponse{
		PageCount: pageCount,
		CharCount: charCount,
		Preview:   preview,
		PDFName:   filename,
	}
}

// ResetSession clears a user's session.
func (s *AIService) ResetSession(userID string) {
	s.sessions.Delete(userID)
}

// GetSession returns the public view of a user's session.
func (s *AIService) GetSession(userID string) *SessionResponse {
	ses := s.sessions.Get(userID)
	if ses == nil {
		return nil
	}
	return &SessionResponse{
		Mode:         ses.Mode,
		PDFName:      ses.PDFName,
		CourseID:     ses.CourseID,
		LearningPath: ses.LearningPath,
		CourseJSON:   ses.CourseJSON,
		MessageCount: len(ses.Messages),
	}
}

// callNVIDIA sends a request to the NVIDIA NIM API.
func (s *AIService) callNVIDIA(messages []Message) (string, error) {
	nvidiaMsgs := make([]nvidiaMessage, len(messages))
	for i, m := range messages {
		nvidiaMsgs[i] = nvidiaMessage{Role: m.Role, Content: m.Content}
	}

	body := nvidiaChatRequest{
		Model:       s.model,
		Messages:    nvidiaMsgs,
		MaxTokens:   defaultMaxTokens,
		Temperature: defaultTemperature,
		TopP:        0.9,
	}

	jsonBody, err := json.Marshal(body)
	if err != nil {
		return "", fmt.Errorf("marshal request: %w", err)
	}

	url := nvidiaBaseURL + "/chat/completions"
	httpReq, err := http.NewRequest("POST", url, bytes.NewReader(jsonBody))
	if err != nil {
		return "", fmt.Errorf("create request: %w", err)
	}
	httpReq.Header.Set("Content-Type", "application/json")
	httpReq.Header.Set("Authorization", "Bearer "+s.apiKey)

	resp, err := s.httpClient.Do(httpReq)
	if err != nil {
		return "", fmt.Errorf("nvidia api call: %w", err)
	}
	defer resp.Body.Close()

	respBody, err := io.ReadAll(resp.Body)
	if err != nil {
		return "", fmt.Errorf("read response: %w", err)
	}

	if resp.StatusCode != http.StatusOK {
		log.Printf("NVIDIA API error (status %d): %s", resp.StatusCode, string(respBody))
		return "", fmt.Errorf("nvidia api returned status %d", resp.StatusCode)
	}

	var nvResp nvidiaChatResponse
	if err := json.Unmarshal(respBody, &nvResp); err != nil {
		return "", fmt.Errorf("unmarshal response: %w", err)
	}

	if nvResp.Error != nil {
		return "", fmt.Errorf("nvidia api error: %s", nvResp.Error.Message)
	}

	if len(nvResp.Choices) == 0 {
		return "", fmt.Errorf("empty response from model")
	}

	return nvResp.Choices[0].Message.Content, nil
}

// extractCoursesJSON tries to find a courses array inside the model's text response.
// Format: {"reply": "...", "courses": [{...}, {...}]}
func extractCoursesJSON(text string) ([]json.RawMessage, string) {
	text = strings.TrimSpace(text)

	// Try various wrappers to find JSON
	jsonStr := extractJSONFromText(text)
	if jsonStr == "" {
		return nil, text
	}

	var wrapper struct {
		Reply   string            `json:"reply"`
		Courses []json.RawMessage `json:"courses"`
	}
	if err := json.Unmarshal([]byte(jsonStr), &wrapper); err != nil || len(wrapper.Courses) == 0 {
		return nil, text
	}

	// Validate each course has at least a title
	for _, c := range wrapper.Courses {
		var test map[string]interface{}
		if err := json.Unmarshal(c, &test); err != nil {
			return nil, text
		}
		if _, ok := test["title"]; !ok {
			return nil, text
		}
	}

	return wrapper.Courses, wrapper.Reply
}

// extractJSONFromText tries multiple strategies to find JSON content in model output.
func extractJSONFromText(text string) string {
	// Strategy 1: <output>...</output> tags
	if idx := findBlock(text, "<output>", "</output>"); idx >= 0 {
		inner := extractBlock(text[idx:], "<output>", "</output>")
		if looksLikeJSON(inner) {
			return inner
		}
	}

	// Strategy 2: Markdown code blocks with ```json
	if idx := findJSONBlock(text, "```json"); idx >= 0 {
		inner := extractBlock(text[idx:], "```json", "```")
		if looksLikeJSON(inner) {
			return inner
		}
	}

	// Strategy 3: Markdown code blocks without language
	if idx := findJSONBlock(text, "```"); idx >= 0 {
		inner := extractBlock(text[idx:], "```", "```")
		if looksLikeJSON(inner) {
			return inner
		}
	}

	// Strategy 4: Any XML-like tag that wraps JSON (e.g., <cursos>, <response>, etc.)
	if idx := strings.Index(text, ">{"); idx >= 0 {
		// Find closing tag after this point
		jsonStart := idx + 1
		candidate := text[jsonStart:]
		// Try to find matching closing tag: </tagname>
		if endIdx := strings.Index(candidate, "</"); endIdx >= 0 {
			candidate = candidate[:endIdx]
		}
		candidate = strings.TrimSpace(candidate)
		if looksLikeJSON(candidate) {
			return candidate
		}
	}

	// Strategy 5: Find any { that looks like JSON
	if idx := strings.Index(text, "{"); idx >= 0 {
		candidate := text[idx:]
		if looksLikeJSON(candidate) {
			return candidate
		}
	}

	return ""
}

// extractCourseJSON tries to find a course JSON inside the model's text response.
func extractCourseJSON(text string) (json.RawMessage, string) {
	text = strings.TrimSpace(text)

	jsonStr := extractJSONFromText(text)
	if jsonStr == "" {
		return nil, text
	}

	course, reply := splitCourseAndReply(jsonStr)
	textReply := text
	if reply != "" {
		textReply = reply
	}
	return course, strings.TrimSpace(textReply)
}

func findBlock(text, startMarker, endMarker string) int {
	start := strings.Index(text, startMarker)
	if start < 0 {
		return -1
	}
	// Must have closing tag
	end := strings.Index(text[start+len(startMarker):], endMarker)
	if end < 0 {
		return -1
	}
	return start
}

func findJSONBlock(text, marker string) int {
	idx := 0
	for idx < len(text) {
		pos := strings.Index(text[idx:], marker)
		if pos < 0 {
			return -1
		}
		return idx + pos
	}
	return -1
}

func extractBlock(text, startMarker, endMarker string) string {
	start := strings.Index(text, startMarker)
	if start < 0 {
		return ""
	}
	start += len(startMarker)
	// Skip newline after opening marker
	if start < len(text) && text[start] == '\n' {
		start++
	}
	end := strings.Index(text[start:], endMarker)
	if end < 0 {
		// No closing marker, take the rest
		return strings.TrimSpace(text[start:])
	}
	return strings.TrimSpace(text[start : start+end])
}

func looksLikeJSON(s string) bool {
	s = strings.TrimSpace(s)
	return strings.HasPrefix(s, "{")
}

// splitCourseAndReply splits a JSON object into the course field and reply.
func splitCourseAndReply(jsonStr string) (json.RawMessage, string) {
	var wrapper struct {
		Reply  string          `json:"reply"`
		Course json.RawMessage `json:"course"`
	}
	if err := json.Unmarshal([]byte(jsonStr), &wrapper); err != nil {
		return nil, ""
	}
	if wrapper.Course != nil {
		// Validate it's a real JSON object
		var test map[string]interface{}
		if err := json.Unmarshal(wrapper.Course, &test); err != nil {
			return nil, wrapper.Reply
		}
		return wrapper.Course, wrapper.Reply
	}
	// If no "course" key but has other course-like keys, treat as raw course
	var rawCourse map[string]interface{}
	if err := json.Unmarshal([]byte(jsonStr), &rawCourse); err == nil {
		if _, hasClasses := rawCourse["classes"]; hasClasses {
			if _, hasTitle := rawCourse["title"]; hasTitle {
				compact, _ := json.Marshal(rawCourse)
				return compact, ""
			}
		}
	}
	return nil, ""
}

func estimatePages(text string) int {
	chars := len([]rune(text))
	return max(1, chars/3000)
}
