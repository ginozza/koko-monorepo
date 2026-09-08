package usecase

import (
	"context"
	"errors"
	"github.com/google/uuid"
	"koko/api/internal/domain"
	"koko/api/internal/repository"
	"koko/api/internal/wompi"
	"strings"
	"time"
	"log"
)

func (s *PlatformService) billingRepository() (*repository.PostgresRepository, error) {
	r, ok := s.repo.(*repository.PostgresRepository)
	if !ok {
		return nil, errors.New("almacenamiento de pagos no disponible")
	}
	return r, nil
}

func (s *PlatformService) RenewalConfig(ctx context.Context) (wompi.RenewalConfig, error) {
 c,err:=wompi.FromEnv();if err!=nil{return wompi.RenewalConfig{},err};return c.RenewalConfig(ctx)
}
func (s *PlatformService) AuthorizeRenewal(ctx context.Context,userID,kind,token,terms,privacy,mode string,amount int)error{
 r,err:=s.billingRepository();if err!=nil{return err}
 state,err:=r.BillingState(userID);if err!=nil{return err}
 q,err:=domain.QuoteBilling(domain.Plan(state["plan"].(string)),mode);if err!=nil{return err}
 if q.AmountInCents!=amount||state["mode"]!=mode||state["parentUserId"]!=(*string)(nil){return errors.New("revisa la cotización de tu membresía")}
 user,ok:=r.GetUser(userID);if !ok{return errors.New("cuenta no disponible")}
 c,err:=wompi.FromEnv();if err!=nil{return err}
 source,err:=c.CreateSource(ctx,kind,token,user.Email,terms,privacy);if err!=nil{return err}
 return r.EnableBillingRenewal(userID,source,kind,amount,mode)
}

// The unique renewal claim prevents retries, replicas and restarts from charging
// the same period twice. Unknown dispatch outcomes require reconciliation.
func(s *PlatformService) RunBillingMaintenance(ctx context.Context){
 ticker:=time.NewTicker(time.Minute);defer ticker.Stop()
 for {select{case <-ctx.Done():return;case <-ticker.C:
  r,err:=s.billingRepository();if err!=nil{continue};c,err:=wompi.FromEnv();if err!=nil{continue}
  ids,err:=r.PendingBillingProviderIDs();if err==nil{for _,id:=range ids{if ctx.Err()!=nil{return};p,e:=c.Transaction(ctx,id);if e==nil{e=r.ApplyVerifiedPayment(p)};if e!=nil{log.Printf("billing reconciliation pending: %s",id)}}}
  for n:=0;n<20;n++{if ctx.Err()!=nil{return};charge,e:=r.ClaimDueRenewal();if e!=nil{log.Printf("billing renewal claim failed: %v",e);break};if charge==nil{break}
   p,e:=c.ChargeRenewal(ctx,charge.Transaction,charge.Email,charge.SourceID,charge.SourceType)
   if p.ID!=""{if recordErr:=r.RecordRenewalProvider(charge.Transaction.Reference,p.ID);recordErr!=nil{log.Printf("billing renewal provider recording failed: %s",charge.Transaction.Reference)}}
   if e==nil{e=r.ApplyVerifiedPayment(p)};if e!=nil{_ =r.MarkRenewalUncertain(charge.Transaction.Reference);log.Printf("billing renewal requires reconciliation: %s",charge.Transaction.Reference)}
  }
 }}
}

func (s *PlatformService) NewBillingCheckout(userID string, plan domain.Plan, mode, key string) (*domain.CheckoutResponse, error) {
	if mode == "" {
		mode = "monthly"
	}
	if key == "" || len(key) > 128 {
		return nil, errors.New("falta una clave válida de idempotencia")
	}
	q, err := domain.QuoteBilling(plan, mode)
	if err != nil {
		return nil, err
	}
	c, err := wompi.FromEnv()
	if err != nil {
		return nil, err
	}
	r, err := s.billingRepository()
	if err != nil {
		return nil, err
	}
	t, err := r.CreateBillingIntent(domain.Transaction{ID: uuid.NewString(), Reference: uuid.NewString(), UserID: userID, Plan: plan, BillingMode: mode, AmountInCents: q.AmountInCents, Currency: "COP", PeriodMonths: q.Months, PaymentType: "subscription", CheckoutKey: key})
	if err != nil {
		return nil, err
	}
	return checkoutResponse(c, t), nil
}
func checkoutResponse(c *wompi.Client, t domain.Transaction) *domain.CheckoutResponse {
	return &domain.CheckoutResponse{Reference: t.Reference, AmountCOP: t.AmountInCents / 100, AmountInCents: t.AmountInCents, Currency: t.Currency, Months: t.PeriodMonths, Mode: t.BillingMode, PublicKey: c.PublicKey, Signature: c.Sign(t.Reference, t.AmountInCents)}
}

func (s *PlatformService) CreateSessionCheckout(userID, sessionID string) (*domain.CheckoutResponse, error) {
	return s.NewSessionCheckout(userID, sessionID, uuid.NewString())
}
func (s *PlatformService) NewSessionCheckout(userID, sessionID, key string) (*domain.CheckoutResponse, error) {
	if key == "" || len(key) > 128 {
		return nil, errors.New("falta una clave válida de idempotencia")
	}
	c, err := wompi.FromEnv()
	if err != nil {
		return nil, err
	}
	r, err := s.billingRepository()
	if err != nil {
		return nil, err
	}
	user, ok := r.GetUser(userID)
	if !ok || user.Plan != domain.PlanBase {
		return nil, errors.New("solo el plan Base compra asientos individuales")
	}
	if user.PlanExpiresAt != nil && user.PlanExpiresAt.Before(time.Now().UTC()) {
		return nil, errors.New("renueva tu plan antes de reservar")
	}
	session, ok := r.GetSession(sessionID)
	if !ok || session.PricePerSeat <= 0 {
		return nil, errors.New("sesión de pago no disponible")
	}
	t, err := r.CreateBillingIntent(domain.Transaction{ID: uuid.NewString(), Reference: uuid.NewString(), UserID: userID, Plan: "mentoring", BillingMode: "monthly", AmountInCents: session.PricePerSeat * 100, Currency: "COP", PeriodMonths: 1, PaymentType: "mentoring", SessionID: &sessionID, CheckoutKey: key})
	if err != nil {
		return nil, err
	}
	return checkoutResponse(c, t), nil
}

func (s *PlatformService) SyncWompiPayment(ctx context.Context, userID, reference, id string) (domain.Transaction, error) {
	r, err := s.billingRepository()
	if err != nil {
		return domain.Transaction{}, err
	}
	if userID != "" {
		t, err := r.BillingTransaction(reference)
		if err != nil || t.UserID != userID {
			return t, errors.New("pago no encontrado")
		}
	}
	c, err := wompi.FromEnv()
	if err != nil {
		return domain.Transaction{}, err
	}
	p, err := c.Transaction(ctx, strings.TrimSpace(id))
	if err != nil {
		return domain.Transaction{}, err
	}
	if reference != "" && p.Reference != reference {
		return domain.Transaction{}, errors.New("el pago no corresponde a esta compra")
	}
	if err = r.ApplyVerifiedPayment(p); err != nil {
		return domain.Transaction{}, err
	}
	return r.BillingTransaction(p.Reference)
}
func (s *PlatformService) BillingTransaction(userID, reference string) (domain.Transaction, error) {
	r, err := s.billingRepository()
	if err != nil {
		return domain.Transaction{}, err
	}
	t, err := r.BillingTransaction(reference)
	if err != nil || t.UserID != userID {
		return domain.Transaction{}, errors.New("pago no encontrado")
	}
	return t, nil
}
func (s *PlatformService) CancelBilling(userID string) error {
	r, err := s.billingRepository()
	if err != nil {
		return err
	}
	return r.CancelBilling(userID)
}
func (s *PlatformService) BillingState(userID string) (map[string]any, error) {
	r, err := s.billingRepository()
	if err != nil {
		return nil, err
	}
	return r.BillingState(userID)
}
