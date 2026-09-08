package wompi

import (
	"bytes"
	"context"
	"crypto/sha256"
	"crypto/subtle"
	"encoding/hex"
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"koko/api/internal/domain"
	"net/http"
	"net/url"
	"os"
	"strconv"
	"strings"
	"time"
)

type Client struct {
	BaseURL, PrivateKey, PublicKey, IntegritySecret, EventsSecret, Environment string
	HTTP                                                                       *http.Client
}

func FromEnv() (*Client, error) {
	c := &Client{PrivateKey: strings.TrimSpace(os.Getenv("WOMPI_PRIVATE_KEY")), PublicKey: strings.TrimSpace(os.Getenv("WOMPI_PUBLIC_KEY")), IntegritySecret: strings.TrimSpace(os.Getenv("WOMPI_INTEGRITY_SECRET")), EventsSecret: strings.TrimSpace(os.Getenv("WOMPI_EVENTS_SECRET"))}
	mode := "prod"
	if strings.HasPrefix(c.PublicKey, "pub_test_") {
		mode = "test"
	}
	if !strings.HasPrefix(c.PublicKey, "pub_"+mode+"_") || !strings.HasPrefix(c.PrivateKey, "prv_"+mode+"_") || !strings.HasPrefix(c.IntegritySecret, mode+"_integrity_") || !strings.HasPrefix(c.EventsSecret, mode+"_events_") {
		return nil, errors.New("Wompi no está configurado correctamente para un mismo ambiente")
	}
	c.Environment = mode
	c.BaseURL = "https://production.wompi.co/v1"
	if mode == "test" {
		c.BaseURL = "https://sandbox.wompi.co/v1"
	}
	c.HTTP = &http.Client{Timeout: 12 * time.Second, CheckRedirect: func(*http.Request, []*http.Request) error { return http.ErrUseLastResponse }}
	return c, nil
}

func (c *Client) Transaction(ctx context.Context, id string) (domain.VerifiedPayment, error) {
	var p domain.VerifiedPayment
	if id == "" || len(id) > 150 || strings.ContainsAny(id, "/?#\\ \t\r\n") {
		return p, errors.New("identificador de pago inválido")
	}
	req, err := http.NewRequestWithContext(ctx, http.MethodGet, c.BaseURL+"/transactions/"+url.PathEscape(id), nil)
	if err != nil {
		return p, err
	}
	req.Header.Set("Authorization", "Bearer "+c.PrivateKey)
	resp, err := c.HTTP.Do(req)
	if err != nil {
		return p, errors.New("no se pudo consultar Wompi")
	}
	defer resp.Body.Close()
	if resp.StatusCode != 200 {
		return p, fmt.Errorf("Wompi respondió HTTP %d al verificar el pago", resp.StatusCode)
	}
	var body struct {
		Data domain.VerifiedPayment `json:"data"`
	}
	dec := json.NewDecoder(io.LimitReader(resp.Body, 1<<20))
	if err = dec.Decode(&body); err != nil {
		return p, errors.New("respuesta inválida de Wompi")
	}
	p = body.Data
	if p.ID != id || p.Reference == "" || p.AmountInCents <= 0 || p.Currency != "COP" {
		return p, errors.New("datos del pago inconsistentes")
	}
	switch p.Status {
	case "PENDING", "APPROVED", "DECLINED", "ERROR", "VOIDED":
	default:
		return p, errors.New("estado de pago desconocido")
	}
	return p, nil
}

func (c *Client) Sign(reference string, cents int) string {
	sum := sha256.Sum256([]byte(reference + strconv.Itoa(cents) + "COP" + c.IntegritySecret))
	return hex.EncodeToString(sum[:])
}

func VerifySignature(body []byte, secret string) bool {
	if strings.TrimSpace(secret) == "" {
		return false
	}
	var event map[string]any
	dec := json.NewDecoder(bytes.NewReader(body))
	dec.UseNumber()
	if dec.Decode(&event) != nil {
		return false
	}
	sig, ok := event["signature"].(map[string]any)
	if !ok {
		return false
	}
	props, ok := sig["properties"].([]any)
	if !ok || len(props) == 0 || len(props) > 30 {
		return false
	}
	encoded, ok := sig["checksum"].(string)
	if !ok {
		return false
	}
	expected, err := hex.DecodeString(encoded)
	if err != nil || len(expected) != sha256.Size {
		return false
	}
	stamp, ok := event["timestamp"].(json.Number)
	if !ok {
		return false
	}
	n, err := stamp.Int64()
	if err != nil || n <= 0 {
		return false
	}
	root, ok := event["data"].(map[string]any)
	if !ok {
		return false
	}
	var b strings.Builder
	for _, property := range props {
		path, ok := property.(string)
		if !ok || path == "" {
			return false
		}
		var current any = root
		for _, part := range strings.Split(path, ".") {
			object, ok := current.(map[string]any)
			if !ok {
				return false
			}
			current, ok = object[part]
			if !ok {
				return false
			}
		}
		switch v := current.(type) {
		case string:
			b.WriteString(v)
		case json.Number:
			b.WriteString(v.String())
		case bool:
			b.WriteString(strconv.FormatBool(v))
		default:
			return false
		}
	}
	b.WriteString(strconv.FormatInt(n, 10))
	b.WriteString(secret)
	sum := sha256.Sum256([]byte(b.String()))
	return subtle.ConstantTimeCompare(sum[:], expected) == 1
}
