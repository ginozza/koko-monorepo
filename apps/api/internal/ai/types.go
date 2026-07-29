package ai

import "encoding/json"

// SessionMode defines whether the session is creating a new course or editing.
type SessionMode string

const (
	ModeCreate SessionMode = "create"
	ModeEdit   SessionMode = "edit"
)

type ToolCall struct {
	ID       string `json:"id"`
	Type     string `json:"type"`
	Function struct {
		Name      string `json:"name"`
		Arguments string `json:"arguments"`
	} `json:"function"`
}

// Message represents a single chat message.
type Message struct {
	Role       string     `json:"role"`
	Content    string     `json:"content"`
	ToolCalls  []ToolCall `json:"tool_calls,omitempty"`
	ToolCallID string     `json:"tool_call_id,omitempty"` // For tool response messages
}

// Session holds the conversational state for one user.
type Session struct {
	UserID       string          `json:"-"`
	Messages     []Message       `json:"messages"`
	PDFText      string          `json:"-"`
	PDFName      string          `json:"pdfName"`
	Mode         SessionMode     `json:"mode"`
	CourseJSON   json.RawMessage `json:"courseJson,omitempty"`
	CourseID     string          `json:"courseId,omitempty"`
	LearningPath string          `json:"learningPath,omitempty"`
}

// ChatRequest is the incoming JSON body for POST /api/ai/chat.
type ChatRequest struct {
	Message      string          `json:"message"`
	Mode         SessionMode     `json:"mode"`
	CourseID     string          `json:"courseId,omitempty"`
	LearningPath string          `json:"learningPath,omitempty"`
	Course       json.RawMessage `json:"course,omitempty"`
}

// ChatResponse is returned after each chat exchange.
type ChatResponse struct {
	Reply           string            `json:"reply"`
	Course          json.RawMessage   `json:"course,omitempty"`
	Courses         []json.RawMessage `json:"courses,omitempty"`
	SuggestedAction string            `json:"suggestedAction,omitempty"`
}

// UploadPDFResponse is returned after PDF upload.
type UploadPDFResponse struct {
	PageCount     int    `json:"pageCount"`
	CharCount     int    `json:"charCount"`
	Preview       string `json:"preview"`
	PDFName       string `json:"pdfName"`
}

// SessionResponse is the public view of a session (no PDF body).
type SessionResponse struct {
	Mode         SessionMode     `json:"mode"`
	PDFName      string          `json:"pdfName"`
	CourseID     string          `json:"courseId,omitempty"`
	LearningPath string          `json:"learningPath,omitempty"`
	CourseJSON   json.RawMessage `json:"courseJson,omitempty"`
	MessageCount int             `json:"messageCount"`
}

// StreamEvent represents a single SSE event in the streaming chat response.
type StreamEvent struct {
	Type    string            `json:"type"`                 // "thinking", "content", "course", "courses", "done", "error"
	Content string            `json:"content,omitempty"`    // text chunk
	Course  json.RawMessage   `json:"course,omitempty"`     // parsed course
	Courses []json.RawMessage `json:"courses,omitempty"`    // parsed courses
	Error   string            `json:"error,omitempty"`      // error message
}
