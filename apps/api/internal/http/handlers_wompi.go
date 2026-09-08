package http

import (
	"encoding/json"
	"github.com/go-chi/chi/v5"
	"io"
	"koko/api/internal/domain"
	"koko/api/internal/wompi"
	"net/http"
)

type CheckoutRequest struct {
	Plan     domain.Plan `json:"plan"`
	Mode     string      `json:"mode"`
	Accepted bool        `json:"accepted"`
}

func(h *Handler) RenewalConfig(w http.ResponseWriter,r *http.Request){
 config,err:=h.service.RenewalConfig(r.Context());if err!=nil{writeJSON(w,503,map[string]string{"error":"no se pudo cargar la autorización de Wompi"});return};writeJSON(w,200,config)
}
func(h *Handler) AuthorizeRenewal(w http.ResponseWriter,r *http.Request){
 user,_:=currentUser(r)
 var req struct{Type string `json:"type"`;Token string `json:"token"`;Terms string `json:"acceptanceToken"`;Privacy string `json:"personalAuth"`;Mode string `json:"mode"`;Amount int `json:"amountInCents"`;Accepted bool `json:"accepted"`}
 if json.NewDecoder(http.MaxBytesReader(w,r.Body,16384)).Decode(&req)!=nil||!req.Accepted{writeJSON(w,400,map[string]string{"error":"debes autorizar expresamente los cobros automáticos"});return}
 if err:=h.service.AuthorizeRenewal(r.Context(),user.ID,req.Type,req.Token,req.Terms,req.Privacy,req.Mode,req.Amount);err!=nil{writeJSON(w,409,map[string]string{"error":err.Error()});return}
 writeJSON(w,200,map[string]string{"message":"Renovación automática autorizada. El primer cargo será al vencer tu período actual."})
}
func(h *Handler) RetiredPaymentEndpoint(w http.ResponseWriter,r *http.Request){writeJSON(w,410,map[string]string{"error":"usa el flujo de pagos verificado de /billing"})}

func (h *Handler) BillingCatalog(w http.ResponseWriter, r *http.Request) {
	quotes := []domain.BillingQuote{}
	for _, plan := range []domain.Plan{domain.PlanBase, domain.PlanPro} {
		for _, mode := range []string{"monthly", "semester", "duo"} {
			q, _ := domain.QuoteBilling(plan, mode)
			quotes = append(quotes, q)
		}
	}
	writeJSON(w, 200, quotes)
}
func (h *Handler) BillingCheckout(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var req CheckoutRequest
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 8192)).Decode(&req) != nil || !req.Accepted {
		writeJSON(w, 400, map[string]string{"error": "acepta las condiciones de la compra para continuar"})
		return
	}
	resp, err := h.service.NewBillingCheckout(user.ID, req.Plan, req.Mode, r.Header.Get("Idempotency-Key"))
	if err != nil {
		writeJSON(w, 400, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, 200, resp)
}
func (h *Handler) SessionCheckout(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	resp, err := h.service.NewSessionCheckout(user.ID, chi.URLParam(r, "id"), r.Header.Get("Idempotency-Key"))
	if err != nil {
		writeJSON(w, 400, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, 200, resp)
}
func (h *Handler) WompiWebhook(w http.ResponseWriter, r *http.Request) {
	c, err := wompi.FromEnv()
	if err != nil {
		writeJSON(w, 503, map[string]string{"error": "configuración de pagos no disponible"})
		return
	}
	body, err := io.ReadAll(http.MaxBytesReader(w, r.Body, 1<<20))
	if err != nil {
		http.Error(w, "invalid body", 400)
		return
	}
	if !validateWompiSignature(body, c.EventsSecret) {
		http.Error(w, "invalid signature", 401)
		return
	}
	var event struct {
		Event       string `json:"event"`
		Environment string `json:"environment"`
		Data        struct {
			Transaction struct {
				ID string `json:"id"`
			} `json:"transaction"`
		} `json:"data"`
	}
	if json.Unmarshal(body, &event) != nil || event.Environment != c.Environment {
		http.Error(w, "invalid environment", 400)
		return
	}
	if event.Event == "transaction.updated" {
		if _, err = h.service.SyncWompiPayment(r.Context(), "", "", event.Data.Transaction.ID); err != nil {
			writeJSON(w, 502, map[string]string{"error": "no se pudo verificar o aplicar el pago"})
			return
		}
	}
	w.WriteHeader(200)
}
func validateWompiSignature(body []byte, secret string) bool {
	return wompi.VerifySignature(body, secret)
}
func (h *Handler) BillingTransaction(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	t, err := h.service.BillingTransaction(user.ID, chi.URLParam(r, "reference"))
	if err != nil {
		writeJSON(w, 404, map[string]string{"error": "pago no encontrado"})
		return
	}
	writeJSON(w, 200, t)
}
func (h *Handler) SyncBillingTransaction(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	var req struct {
		ID string `json:"id"`
	}
	if json.NewDecoder(http.MaxBytesReader(w, r.Body, 4096)).Decode(&req) != nil {
		http.Error(w, "invalid body", 400)
		return
	}
	t, err := h.service.SyncWompiPayment(r.Context(), user.ID, chi.URLParam(r, "reference"), req.ID)
	if err != nil {
		writeJSON(w, 409, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, 200, t)
}
func (h *Handler) BillingState(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	state, err := h.service.BillingState(user.ID)
	if err != nil {
		writeJSON(w, 500, map[string]string{"error": "no se pudo cargar la membresía"})
		return
	}
	writeJSON(w, 200, state)
}
func (h *Handler) CancelBilling(w http.ResponseWriter, r *http.Request) {
	user, _ := currentUser(r)
	if err := h.service.CancelBilling(user.ID); err != nil {
		writeJSON(w, 409, map[string]string{"error": err.Error()})
		return
	}
	writeJSON(w, 200, map[string]string{"message": "Cancelación registrada. Mantienes el acceso hasta el vencimiento."})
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
