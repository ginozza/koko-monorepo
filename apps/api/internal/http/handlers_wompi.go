package http

import (
	"crypto/sha256"
	"encoding/hex"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"os"
	"strconv"
	"strings"

	"github.com/go-chi/chi/v5"
	"github.com/google/uuid"
	"koko/api/internal/domain"
)

type CheckoutRequest struct {
	Plan domain.Plan `json:"plan"`
	Mode string      `json:"mode"` // "monthly", "semester", "duo"
}

// BillingCheckout creates an intention and returns the reference and signature for the Wompi Widget
func (h *Handler) BillingCheckout(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(userContextKey).(domain.User)

	var req CheckoutRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}
	
	if req.Mode == "" {
		req.Mode = "monthly"
	}

	var baseMonthlyCOP int
	switch req.Plan {
	case domain.PlanBase:
		baseMonthlyCOP = 1490000 // $14,900 COP in cents
	case domain.PlanPro:
		baseMonthlyCOP = 3490000 // $34,900 COP in cents
	case domain.PlanPlus:
		baseMonthlyCOP = 5490000 // $54,900 COP in cents
	default:
		http.Error(w, "Invalid plan", http.StatusBadRequest)
		return
	}
	
	amountCOP := baseMonthlyCOP
	
	if req.Mode == "semester" {
		amountCOP = int(float64(baseMonthlyCOP) * 0.90) // 10% off
	} else if req.Mode == "duo" {
		amountCOP = int(float64(baseMonthlyCOP) * 0.80 * 2) // 20% off, but for 2 people
	}

	reference := uuid.New().String()

	tx := domain.Transaction{
		ID:          uuid.New().String(),
		UserID:      user.ID,
		Reference:   reference,
		AmountCOP:   amountCOP,
		Plan:        req.Plan,
		Status:      "pending",
		PaymentType: "subscription",
		BillingMode: req.Mode,
	}

	if err := h.service.SaveTransaction(tx); err != nil {
		http.Error(w, "Error saving transaction", http.StatusInternalServerError)
		return
	}

	currency := "COP"
	integritySecret := os.Getenv("WOMPI_INTEGRITY_SECRET")
	pubKey := os.Getenv("WOMPI_PUBLIC_KEY")

	if integritySecret == "" || pubKey == "" {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "Wompi no está configurado en el servidor. Faltan WOMPI_INTEGRITY_SECRET o WOMPI_PUBLIC_KEY."})
		return
	}

	rawString := fmt.Sprintf("%s%d%s%s", reference, amountCOP, currency, integritySecret)
	hash := sha256.Sum256([]byte(rawString))
	signature := hex.EncodeToString(hash[:])

	resp := domain.CheckoutResponse{
		Reference: reference,
		AmountCOP: amountCOP,
		Signature: signature,
		PublicKey: pubKey,
	}

	w.Header().Set("Content-Type", "application/json")
	json.NewEncoder(w).Encode(resp)
}

// SessionCheckout initializes a Wompi payment for a mentoring session booking.
func (h *Handler) SessionCheckout(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(userContextKey).(domain.User)
	sessionID := chi.URLParam(r, "id")

	resp, err := h.service.CreateSessionCheckout(user.ID, sessionID)
	if err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}

	writeJSON(w, http.StatusOK, resp)
}

// WompiWebhook handles Wompi events (transaction.updated, subscription events)
func (h *Handler) WompiWebhook(w http.ResponseWriter, r *http.Request) {
	body, err := io.ReadAll(r.Body)
	if err != nil {
		http.Error(w, "Bad Request", http.StatusBadRequest)
		return
	}

	eventsSecret := os.Getenv("WOMPI_EVENTS_SECRET")
	if eventsSecret == "" {
		fmt.Println("WOMPI_EVENTS_SECRET not set, skipping signature validation")
	} else {
		if !validateWompiSignature(body, eventsSecret) {
			fmt.Println("Wompi webhook: invalid signature")
			http.Error(w, "Unauthorized", http.StatusUnauthorized)
			return
		}
	}

	var payload struct {
		Event string `json:"event"`
		Data  struct {
			Transaction struct {
				ID              string `json:"id"`
				Reference       string `json:"reference"`
				Status          string `json:"status"`
				AmountInCents   int    `json:"amount_in_cents"`
				PaymentMethod   struct {
					Type string `json:"type"`
				} `json:"payment_method"`
				PaymentSourceID *int `json:"payment_source_id"`
			} `json:"transaction"`
		} `json:"data"`
		Environment string `json:"environment"`
		Timestamp   int64  `json:"timestamp"`
	}

	if err := json.Unmarshal(body, &payload); err != nil {
		http.Error(w, "Bad Request", http.StatusBadRequest)
		return
	}

	// Wompi sends the same transaction.updated event for both initial payments
	// and subscription renewal charges. ConfirmTransaction handles both cases:
	// initial → creates Wompi subscription; renewal → extends planExpiresAt.
	if payload.Event == "transaction.updated" {
		ref := payload.Data.Transaction.Reference
		status := payload.Data.Transaction.Status
		wompiID := payload.Data.Transaction.ID
		paymentSourceID := payload.Data.Transaction.PaymentSourceID

		if err := h.service.ConfirmTransaction(ref, wompiID, status, paymentSourceID); err != nil {
			fmt.Printf("Error confirming tx %s: %v\n", ref, err)
			http.Error(w, "Internal error", http.StatusInternalServerError)
			return
		}
	} else {
		fmt.Printf("Unhandled Wompi event: %s\n", payload.Event)
	}

	w.WriteHeader(http.StatusOK)
}

// validateWompiSignature verifies the checksum of a Wompi webhook payload.
// The checksum is computed as SHA-256 of the concatenation of the string values
// of the properties listed in signature.properties, followed by the events secret.
// Wompi's properties (e.g. "transaction.id") are relative to the "data" subtree.
func validateWompiSignature(body []byte, eventsSecret string) bool {
	var event map[string]interface{}
	if err := json.Unmarshal(body, &event); err != nil {
		return false
	}

	sig, ok := event["signature"].(map[string]interface{})
	if !ok {
		return false
	}

	properties, ok := sig["properties"].([]interface{})
	if !ok {
		return false
	}

	checksum, ok := sig["checksum"].(string)
	if !ok {
		return false
	}

	// Wompi signature properties are relative to the "data" subtree.
	root, _ := event["data"].(map[string]interface{})
	if root == nil {
		root = event
	}

	var parts []string
	for _, prop := range properties {
		propStr, ok := prop.(string)
		if !ok {
			return false
		}
		val := getNestedValue(root, propStr)
		parts = append(parts, val)
	}
	parts = append(parts, eventsSecret)

	toHash := strings.Join(parts, "")
	hash := sha256.Sum256([]byte(toHash))
	computed := hex.EncodeToString(hash[:])

	return computed == checksum
}

// getNestedValue retrieves a value from a nested map using a dot-separated path.
// For example, "transaction.id" traverses root["transaction"]["id"].
func getNestedValue(root map[string]interface{}, path string) string {
	parts := strings.Split(path, ".")

	var current interface{} = root
	for _, part := range parts {
		m, ok := current.(map[string]interface{})
		if !ok {
			return ""
		}
		current = m[part]
	}

	switch v := current.(type) {
	case string:
		return v
	case float64:
		if v == float64(int64(v)) {
			return strconv.FormatInt(int64(v), 10)
		}
		return strconv.FormatFloat(v, 'f', -1, 64)
	case bool:
		return strconv.FormatBool(v)
	case nil:
		return ""
	default:
		return fmt.Sprintf("%v", v)
	}
}

func (h *Handler) GetSubscriptionInvites(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(userContextKey).(domain.User)
	invites, err := h.service.GetPendingInvitesForUser(user.ID)
	if err != nil {
		http.Error(w, "Internal Server Error", http.StatusInternalServerError)
		return
	}
	writeJSON(w, http.StatusOK, invites)
}

type RedeemRequest struct {
	InviteCode string `json:"inviteCode"`
}

func (h *Handler) RedeemSubscriptionInvite(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(userContextKey).(domain.User)
	
	var req RedeemRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		http.Error(w, "Invalid request", http.StatusBadRequest)
		return
	}
	
	if err := h.service.RedeemInvite(user.ID, req.InviteCode); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	
	writeJSON(w, http.StatusOK, map[string]string{"message": "Invite redeemed successfully"})
}


func (h *Handler) LeaveDuoPlan(w http.ResponseWriter, r *http.Request) {
	user := r.Context().Value(userContextKey).(domain.User)
	
	if err := h.service.LeaveDuoPlan(user.ID); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": err.Error()})
		return
	}
	
	writeJSON(w, http.StatusOK, map[string]string{"message": "Has abandonado el plan Duo exitosamente. Ahora tu cuenta es Free."})
}
