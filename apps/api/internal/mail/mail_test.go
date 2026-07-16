package mail

import (
	"strings"
	"testing"
)

func TestPasswordResetTemplate(t *testing.T) {
	html := PasswordResetTemplate("Juan", "ABC123")
	if !strings.Contains(html, "Juan") {
		t.Error("template should contain name")
	}
	if !strings.Contains(html, "ABC123") {
		t.Error("template should contain code")
	}
	if !strings.Contains(html, "<html") {
		t.Error("template should be valid HTML")
	}
}

func TestWelcomeTemplate(t *testing.T) {
	html := WelcomeTemplate("Maria")
	if !strings.Contains(html, "Maria") {
		t.Error("template should contain name")
	}
	if !strings.Contains(html, "Bienvenido") && !strings.Contains(html, "Bienvenida") {
		t.Log("welcome template rendered without gender-specific greeting")
	}
	if !strings.Contains(html, "<html") {
		t.Error("template should be valid HTML")
	}
}

func TestBgLayout(t *testing.T) {
	result := bgLayout("<p>test</p>")
	if !strings.Contains(result, "<p>test</p>") {
		t.Error("layout should contain body content")
	}
	if !strings.Contains(result, "<html") {
		t.Error("layout should be valid HTML")
	}
}

func TestBuildMessage(t *testing.T) {
	msg := buildMessage("koko@test.dev", "user@test.dev", "Subject Line", "<p>Body</p>")
	if !strings.Contains(msg, "koko@test.dev") {
		t.Error("message should contain from")
	}
	if !strings.Contains(msg, "user@test.dev") {
		t.Error("message should contain to")
	}
	if !strings.Contains(msg, "Subject Line") {
		t.Error("message should contain subject")
	}
	if !strings.Contains(msg, "<p>Body</p>") {
		t.Error("message should contain body")
	}
	if !strings.Contains(msg, "MIME") {
		t.Error("message should have MIME headers")
	}
}

func TestNewMailer(t *testing.T) {
	mailer := NewMailer("smtp.test.com", "587", "user", "pass", "from@test.dev")
	if mailer == nil {
		t.Error("NewMailer should return non-nil Mailer")
	}
}

func TestLogSenderSend(t *testing.T) {
	sender := &LogSender{}
	err := sender.Send("to@test.dev", "Subject", "<p>Body</p>")
	if err != nil {
		t.Errorf("LogSender.Send should not error: %v", err)
	}
}
