package mail

import (
	"crypto/tls"
	"fmt"
	"log"
	"net/smtp"
	"strings"
)

// Mailer defines the interface for sending emails.
type Mailer interface {
	Send(to, subject, htmlBody string) error
}

// SMTPSender sends emails via SMTP with optional STARTTLS.
type SMTPSender struct {
	Host string
	Port string
	User string
	Pass string
	From string
}

// Send delivers an email via SMTP using the SMTPSender's configuration.
func (s *SMTPSender) Send(to, subject, htmlBody string) error {
	addr := fmt.Sprintf("%s:%s", s.Host, s.Port)

	auth := smtp.PlainAuth("", s.User, s.Pass, s.Host)

	msg := buildMessage(s.From, to, subject, htmlBody)

	// Try STARTTLS first; fall back to plain SMTP for local dev.
	if err := sendTLS(addr, auth, s.From, to, msg); err != nil {
		if err2 := smtp.SendMail(addr, auth, s.From, []string{to}, []byte(msg)); err2 != nil {
			return fmt.Errorf("smtp send failed (tls: %w, fallback: %w)", err, err2)
		}
	}
	return nil
}

// LogSender is a dev-mode mailer that logs emails to stdout.
type LogSender struct {
	From string
}

// Send logs the email details to stdout instead of sending them.
func (l *LogSender) Send(to, subject, htmlBody string) error {
	log.Printf("\n--- ENVIANDO CORREO (LOG) ---\nPara: %s\nAsunto: %s\nCuerpo:\n%s\n------------------------------\n", to, subject, htmlBody)
	return nil
}

// NewMailer returns a LogSender if host is empty, otherwise an SMTPSender.
func NewMailer(host, port, user, pass, from string) Mailer {
	if strings.TrimSpace(host) == "" {
		return &LogSender{From: from}
	}
	return &SMTPSender{
		Host: host,
		Port: port,
		User: user,
		Pass: pass,
		From: from,
	}
}

// buildMessage constructs the raw RFC 822 message.
func buildMessage(from, to, subject, htmlBody string) string {
	headers := make([]string, 0, 6)
	headers = append(headers, fmt.Sprintf("From: %s", from))
	headers = append(headers, fmt.Sprintf("To: %s", to))
	headers = append(headers, fmt.Sprintf("Subject: %s", subject))
	headers = append(headers, "MIME-Version: 1.0")
	headers = append(headers, "Content-Type: text/html; charset=\"utf-8\"")
	headers = append(headers, "")
	headers = append(headers, htmlBody)
	return strings.Join(headers, "\r\n")
}

// sendTLS dials the SMTP server, upgrades to STARTTLS, and sends the message.
func sendTLS(addr string, auth smtp.Auth, from, to, msg string) error {
	tlsConf := &tls.Config{
		ServerName: addr[:strings.IndexByte(addr, ':')],
	}

	conn, err := tls.Dial("tcp", addr, tlsConf)
	if err != nil {
		return fmt.Errorf("tls dial: %w", err)
	}

	client, err := smtp.NewClient(conn, addr[:strings.IndexByte(addr, ':')])
	if err != nil {
		conn.Close()
		return fmt.Errorf("smtp client: %w", err)
	}
	defer client.Close()

	if err = client.Auth(auth); err != nil {
		return fmt.Errorf("smtp auth: %w", err)
	}

	if err = client.Mail(from); err != nil {
		return fmt.Errorf("smtp mail: %w", err)
	}

	if err = client.Rcpt(to); err != nil {
		return fmt.Errorf("smtp rcpt: %w", err)
	}

	w, err := client.Data()
	if err != nil {
		return fmt.Errorf("smtp data: %w", err)
	}

	if _, err = w.Write([]byte(msg)); err != nil {
		return fmt.Errorf("smtp write: %w", err)
	}

	if err = w.Close(); err != nil {
		return fmt.Errorf("smtp close: %w", err)
	}

	return client.Quit()
}
