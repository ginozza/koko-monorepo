package http

import (
	"encoding/json"
	"log"
	"net/http"
	"os"
	"strings"
	"time"
)

// StructuredLogger provides JSON-formatted logging for observability.
type StructuredLogger struct {
	Service string `json:"service"`
}

func NewStructuredLogger() *StructuredLogger {
	hostname, _ := os.Hostname()
	return &StructuredLogger{Service: "koko-api@" + hostname}
}

func (l *StructuredLogger) Info(msg string, fields map[string]interface{}) {
	l.emit("INFO", msg, fields)
}

func (l *StructuredLogger) Warn(msg string, fields map[string]interface{}) {
	l.emit("WARN", msg, fields)
}

func (l *StructuredLogger) Error(msg string, fields map[string]interface{}) {
	l.emit("ERROR", msg, fields)
}

func (l *StructuredLogger) emit(level, msg string, fields map[string]interface{}) {
	entry := map[string]interface{}{
		"timestamp": time.Now().UTC().Format(time.RFC3339),
		"level":     level,
		"service":   l.Service,
		"message":   msg,
	}
	for k, v := range fields {
		entry[k] = v
	}
	data, _ := json.Marshal(entry)
	log.Println(string(data))
}

// StructuredLoggerMiddleware logs every HTTP request as structured JSON.
func (h *Handler) StructuredLoggerMiddleware(next http.Handler) http.Handler {
	logger := NewStructuredLogger()
	return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		start := time.Now()

		// Wrap response writer to capture status code
		wrapped := &responseWriter{ResponseWriter: w, statusCode: http.StatusOK}
		next.ServeHTTP(wrapped, r)

		duration := time.Since(start)
		userID := "anonymous"
		if user, ok := currentUser(r); ok {
			userID = user.ID
		}

		logger.Info("http_request", map[string]interface{}{
			"method":     r.Method,
			"path":       r.URL.Path,
			"status":     wrapped.statusCode,
			"durationMs": duration.Milliseconds(),
			"userId":     userID,
			"remoteAddr": clientIP(r),
			"userAgent":  strings.TrimSpace(r.UserAgent())[:min(len(r.UserAgent()), 120)],
		})
	})
}

type responseWriter struct {
	http.ResponseWriter
	statusCode int
}

func (rw *responseWriter) WriteHeader(code int) {
	rw.statusCode = code
	rw.ResponseWriter.WriteHeader(code)
}
