package repository

import (
	"context"
	"database/sql"
	"errors"
	"github.com/google/uuid"
	"koko/api/internal/domain"
	"time"
)

const billingColumns = `id,COALESCE(user_id,''),reference,wompi_transaction_id,amount_in_cents,plan,status,session_id,payment_type,COALESCE(billing_mode,'monthly'),created_at,updated_at,currency,period_months,COALESCE(checkout_key,''),fulfillment_status,applied_at`

type billingScanner interface{ Scan(...any) error }

func scanBilling(row billingScanner) (domain.Transaction, error) {
	var t domain.Transaction
	err := row.Scan(&t.ID, &t.UserID, &t.Reference, &t.WompiTransactionID, &t.AmountInCents, &t.Plan, &t.Status, &t.SessionID, &t.PaymentType, &t.BillingMode, &t.CreatedAt, &t.UpdatedAt, &t.Currency, &t.PeriodMonths, &t.CheckoutKey, &t.FulfillmentStatus, &t.AppliedAt)
	t.AmountCOP = t.AmountInCents / 100
	return t, err
}
func (r *PostgresRepository) BillingTransaction(reference string) (domain.Transaction, error) {
	return scanBilling(r.db.QueryRow(`SELECT `+billingColumns+` FROM transactions WHERE reference=$1`, reference))
}
func (r *PostgresRepository) BillingTransactions() []domain.Transaction {
	rows, err := r.db.Query(`SELECT ` + billingColumns + ` FROM transactions ORDER BY created_at DESC LIMIT 500`)
	if err != nil {
		return nil
	}
	defer rows.Close()
	result := []domain.Transaction{}
	for rows.Next() {
		t, err := scanBilling(rows)
		if err == nil {
			result = append(result, t)
		}
	}
	return result
}

func (r *PostgresRepository) CreateBillingIntent(t domain.Transaction) (domain.Transaction, error) {
	tx, err := r.db.Begin()
	if err != nil {
		return t, err
	}
	defer tx.Rollback()
	var active bool
	if err = tx.QueryRow(`SELECT is_active FROM users WHERE id=$1 FOR UPDATE`, t.UserID).Scan(&active); err != nil || !active {
		return t, errors.New("cuenta no disponible")
	}
	existing, err := scanBilling(tx.QueryRow(`SELECT `+billingColumns+` FROM transactions WHERE user_id=$1 AND checkout_key=$2`, t.UserID, t.CheckoutKey))
	if err == nil {
		if existing.Plan != t.Plan || existing.BillingMode != t.BillingMode || existing.PaymentType != t.PaymentType || pointerString(existing.SessionID) != pointerString(t.SessionID) {
			return t, errors.New("la clave de pago ya pertenece a otra compra")
		}
		return existing, tx.Commit()
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return t, err
	}
	// Reopening an unfinished checkout does not create another simultaneous payment intention.
	existing, err = scanBilling(tx.QueryRow(`SELECT `+billingColumns+` FROM transactions WHERE user_id=$1 AND plan=$2 AND billing_mode=$3 AND payment_type=$4 AND COALESCE(session_id,'')=$5 AND amount_in_cents=$6 AND status='PENDING' AND created_at>now()-interval '20 minutes' ORDER BY created_at DESC LIMIT 1`, t.UserID, t.Plan, t.BillingMode, t.PaymentType, pointerString(t.SessionID), t.AmountInCents))
	if err == nil {
		return existing, tx.Commit()
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return t, err
	}
	if t.PaymentType == "subscription" {
		var plan, mode string
		var expires *time.Time
		var parent *string
		err = tx.QueryRow(`SELECT plan,COALESCE(billing_mode,'monthly'),plan_expires_at,parent_user_id FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, t.UserID).Scan(&plan, &mode, &expires, &parent)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return t, err
		}
		if parent != nil {
			return t, errors.New("sal del plan Dúo antes de comprar un plan propio")
		}
		if plan != "" && plan != "free_trial" && (expires == nil || expires.After(time.Now())) && (plan != string(t.Plan) || mode != t.BillingMode) {
			return t, errors.New("puedes cambiar de plan o modalidad al terminar tu período actual; conservarás el acceso pagado")
		}
	}
	if t.SessionID != nil {
		var price, max, current int
		var status string
		var scheduled time.Time
		if err = tx.QueryRow(`SELECT price_per_seat,max_attendees,current_attendees,status,scheduled_at FROM mentoring_sessions WHERE id=$1 FOR UPDATE`, *t.SessionID).Scan(&price, &max, &current, &status, &scheduled); err != nil {
			return t, err
		}
		var reserved int
		err = tx.QueryRow(`SELECT count(*) FROM mentoring_payment_holds WHERE session_id=$1 AND expires_at>now()`, *t.SessionID).Scan(&reserved)
		if err != nil {
			return t, err
		}
		var booked bool
		err = tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM mentoring_bookings WHERE user_id=$1 AND session_id=$2)`, t.UserID, *t.SessionID).Scan(&booked)
		if err != nil {
			return t, err
		}
		if booked || current+reserved >= max || status != "upcoming" || !scheduled.After(time.Now()) || price*100 != t.AmountInCents {
			return t, errors.New("la sesión cambió, no tiene cupo o ya estás inscrito")
		}
	}
	t.CreatedAt = time.Now().UTC()
	t.UpdatedAt = t.CreatedAt
	t.Status = "PENDING"
	t.FulfillmentStatus = "pending"
	_, err = tx.Exec(`INSERT INTO transactions(id,user_id,reference,amount_cop,amount_in_cents,currency,plan,status,payment_type,session_id,billing_mode,period_months,checkout_key,created_at,updated_at) VALUES($1,$2,$3,$4,$5,$6,$7,'PENDING',$8,$9,$10,$11,$12,$13,$13)`, t.ID, t.UserID, t.Reference, t.AmountInCents/100, t.AmountInCents, t.Currency, t.Plan, t.PaymentType, t.SessionID, t.BillingMode, t.PeriodMonths, t.CheckoutKey, t.CreatedAt)
	if err != nil {
		return t, err
	}
	if t.SessionID != nil {
		_, err = tx.Exec(`INSERT INTO mentoring_payment_holds(reference,session_id,user_id,expires_at) VALUES($1,$2,$3,now()+interval '30 minutes')`, t.Reference, *t.SessionID, t.UserID)
		if err != nil {
			return t, err
		}
	}
	return t, tx.Commit()
}
func pointerString(p *string) string {
	if p == nil {
		return ""
	}
	return *p
}

// ApplyVerifiedPayment accepts only a server-fetched, canonical Wompi transaction.
// All local payment evidence and entitlement changes commit together.
func (r *PostgresRepository) ApplyVerifiedPayment(p domain.VerifiedPayment) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var userID string
	if err = tx.QueryRow(`SELECT COALESCE(user_id,'') FROM transactions WHERE reference=$1`, p.Reference).Scan(&userID); err != nil {
		return err
	}
	if userID != "" {
		var id string
		if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, userID).Scan(&id); err != nil {
			return err
		}
	}
	t, err := scanBilling(tx.QueryRow(`SELECT `+billingColumns+` FROM transactions WHERE reference=$1 FOR UPDATE`, p.Reference))
	if err != nil {
		return err
	}
	if p.AmountInCents != t.AmountInCents || p.Currency != t.Currency {
		return errors.New("el importe o la moneda de Wompi no coincide con la compra")
	}
	var priorReference string
	err = tx.QueryRow(`SELECT reference FROM billing_events WHERE provider_id=$1`, p.ID).Scan(&priorReference)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if err == nil && priorReference != p.Reference {
		return errors.New("el pago ya está asociado a otra referencia")
	}
	_, err = tx.Exec(`INSERT INTO billing_events(provider_id,reference,status) VALUES($1,$2,$3) ON CONFLICT(provider_id) DO UPDATE SET status=EXCLUDED.status,verified_at=now()`, p.ID, p.Reference, p.Status)
	if err != nil {
		return err
	}
	// One accounting record per actual provider payment, not per delivery attempt.
	if p.Status != "PENDING" {
		ledgerStatus := "failed"
		if p.Status == "APPROVED" {
			ledgerStatus = "completed"
		}
		if p.Status == "VOIDED" {
			ledgerStatus = "refunded"
		}
		_, err = tx.Exec(`INSERT INTO payment_events(id,user_id,plan,amount_cop,status,idempotency_key,provider,provider_reference,confirmed_at,created_at) VALUES($1,NULLIF($2,''),$3,$4,$5,$1,'wompi',$6,COALESCE($7,now()),$8) ON CONFLICT(id) DO UPDATE SET status=EXCLUDED.status,confirmed_at=EXCLUDED.confirmed_at WHERE payment_events.status NOT IN ('completed','refunded') OR EXCLUDED.status='refunded'`, "wompi-"+p.ID, userID, t.Plan, p.AmountInCents/100, ledgerStatus, p.ID, p.FinalizedAt, t.CreatedAt)
		if err != nil {
			return err
		}
	}
	if t.AppliedAt != nil {
		if pointerString(t.WompiTransactionID) != p.ID && p.Status == "APPROVED" {
			_, err = tx.Exec(`UPDATE transactions SET fulfillment_status='duplicate_payment_review',updated_at=now() WHERE reference=$1`, p.Reference)
		}
		if pointerString(t.WompiTransactionID) == p.ID && p.Status == "VOIDED" {
			_, err = tx.Exec(`UPDATE transactions SET status='VOIDED',fulfillment_status='refund_review',updated_at=now() WHERE reference=$1`, p.Reference)
		}
		if err != nil {
			return err
		}
		return tx.Commit()
	}
	// An out-of-order pending/failure must not downgrade a previously approved intent.
	if p.Status != "APPROVED" {
		if t.Status == "PENDING" || pointerString(t.WompiTransactionID) == p.ID && p.Status != "PENDING" {
			_, err = tx.Exec(`UPDATE transactions SET status=$2,wompi_transaction_id=$3,updated_at=now() WHERE reference=$1`, p.Reference, p.Status, p.ID)
			if err != nil {
				return err
			}
		}
		if p.Status != "PENDING" {
			_, err = tx.Exec(`DELETE FROM mentoring_payment_holds WHERE reference=$1`, p.Reference)
			if err != nil {
				return err
			}
		}
		return tx.Commit()
	}
	fulfillment := "applied"
	if userID == "" {
		fulfillment = "account_deleted_review"
	} else if t.PaymentType == "mentoring" && t.SessionID != nil {
		fulfillment, err = fulfillPaidSession(tx, t)
		if err != nil {
			return err
		}
	} else {
		if t.Plan != domain.PlanBase && t.Plan != domain.PlanPro && t.Plan != domain.PlanPlus {
			return errors.New("plan de compra inválido")
		}
		var previousPlan, previousMode string
		var expiry *time.Time
		var parent *string
		err = tx.QueryRow(`SELECT plan,COALESCE(billing_mode,'monthly'),plan_expires_at,parent_user_id FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, userID).Scan(&previousPlan, &previousMode, &expiry, &parent)
		if err != nil && !errors.Is(err, sql.ErrNoRows) {
			return err
		}
		paidAt := time.Now().UTC()
		if p.FinalizedAt != nil {
			paidAt = p.FinalizedAt.UTC()
		}
		if parent != nil || (previousPlan != "" && previousPlan != "free_trial" && expiry != nil && expiry.After(paidAt) && (previousPlan != string(t.Plan) || previousMode != t.BillingMode)) {
			fulfillment = "plan_conflict_review"
		} else {
			start := paidAt
			if expiry != nil && expiry.After(start) && previousPlan == string(t.Plan) && previousMode == t.BillingMode {
				start = *expiry
			}
			expires := domain.AddBillingMonths(start, t.PeriodMonths)
			seats := 1
			if t.BillingMode == "duo" {
				seats = 2
			}
			_, err = tx.Exec(`INSERT INTO user_subscriptions(user_id,plan,plan_expires_at,subscription_status,billing_mode,seats_total,seats_used,cancel_at_period_end) VALUES($1,$2,$3,'active',$4,$5,1,false) ON CONFLICT(user_id) DO UPDATE SET plan=EXCLUDED.plan,plan_expires_at=EXCLUDED.plan_expires_at,subscription_status='active',billing_mode=EXCLUDED.billing_mode,seats_total=EXCLUDED.seats_total,auto_renew=CASE WHEN user_subscriptions.plan=EXCLUDED.plan AND user_subscriptions.billing_mode=EXCLUDED.billing_mode THEN user_subscriptions.auto_renew ELSE false END,updated_at=now()`, userID, t.Plan, expires, t.BillingMode, seats)
			if err != nil {
				return err
			}
			if t.BillingMode == "duo" {
				_, err = tx.Exec(`UPDATE user_subscriptions SET plan=$2,plan_expires_at=$3,subscription_status='active',updated_at=now() WHERE parent_user_id=$1`, userID, t.Plan, expires)
				if err != nil {
					return err
				}
				_, err = tx.Exec(`UPDATE user_subscriptions SET seats_used=1+(SELECT count(*) FROM user_subscriptions WHERE parent_user_id=$1) WHERE user_id=$1`, userID)
				if err != nil {
					return err
				}
				_, err = tx.Exec(`INSERT INTO subscription_invites(id,payer_user_id,invite_code,status) SELECT $1,$2,$3,'pending' WHERE NOT EXISTS(SELECT 1 FROM user_subscriptions WHERE parent_user_id=$2) ON CONFLICT DO NOTHING`, uuid.NewString(), userID, "DUO-"+uuid.NewString())
				if err != nil {
					return err
				}
			}
		}
	}
	_, err = tx.Exec(`UPDATE transactions SET status='APPROVED',wompi_transaction_id=$2,applied_at=now(),fulfillment_status=$3,updated_at=now() WHERE reference=$1`, p.Reference, p.ID, fulfillment)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO audit_logs(id,actor_id,action,entity,entity_id,meta) VALUES($1,'wompi:verified','payment_processed','transaction',$2,jsonb_build_object('provider_id',$3::text,'fulfillment',$4::text))`, uuid.NewString(), t.ID, p.ID, fulfillment)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	r.invalidateBillingUsers(userID)
	return nil
}

func fulfillPaidSession(tx *sql.Tx, t domain.Transaction) (string, error) {
	var status string
	var max, current int
	var scheduled time.Time
	err := tx.QueryRow(`SELECT status,max_attendees,current_attendees,scheduled_at FROM mentoring_sessions WHERE id=$1 FOR UPDATE`, *t.SessionID).Scan(&status, &max, &current, &scheduled)
	if errors.Is(err, sql.ErrNoRows) {
		return "booking_review", nil
	}
	if err != nil {
		return "", err
	}
	var booked bool
	err = tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM mentoring_bookings WHERE session_id=$1 AND user_id=$2)`, *t.SessionID, t.UserID).Scan(&booked)
	if err != nil {
		return "", err
	}
	_, err = tx.Exec(`DELETE FROM mentoring_payment_holds WHERE reference=$1`, t.Reference)
	if err != nil {
		return "", err
	}
	if booked {
		return "duplicate_booking_review", nil
	}
	var held int
 if err=tx.QueryRow(`SELECT count(*) FROM mentoring_payment_holds WHERE session_id=$1 AND expires_at>now()`,*t.SessionID).Scan(&held);err!=nil{return "",err}
 if status != "upcoming" || !scheduled.After(time.Now()) || current+held >= max {
		return "booking_review", nil
	}
	_, err = tx.Exec(`INSERT INTO mentoring_bookings(user_id,session_id) VALUES($1,$2)`, t.UserID, *t.SessionID)
	if err != nil {
		return "", err
	}
	_, err = tx.Exec(`UPDATE mentoring_sessions SET current_attendees=current_attendees+1 WHERE id=$1`, *t.SessionID)
	return "applied", err
}

func (r *PostgresRepository) invalidateBillingUsers(userID string) {
	if r.redis == nil {
		return
	}
	r.redis.Del(context.Background(), "user:cache:"+userID)
	rows, err := r.db.Query(`SELECT user_id FROM user_subscriptions WHERE parent_user_id=$1`, userID)
	if err != nil {
		return
	}
	defer rows.Close()
	for rows.Next() {
		var id string
		if rows.Scan(&id) == nil {
			r.redis.Del(context.Background(), "user:cache:"+id)
		}
	}
}

func (r *PostgresRepository) CancelBilling(userID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var id string
	if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, userID).Scan(&id); err != nil {
		return err
	}
	var parent *string
	var external *string
	if err = tx.QueryRow(`SELECT parent_user_id,wompi_subscription_id FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, userID).Scan(&parent, &external); err != nil {
		return errors.New("no tienes una membresía para cancelar")
	}
	if parent != nil {
		return errors.New("usa la opción de salir del plan Dúo")
	}
	if external != nil && *external != "" {
		return errors.New("esta cuenta tiene una suscripción externa que requiere cancelación con soporte")
	}
	_, err = tx.Exec(`UPDATE user_subscriptions SET cancel_at_period_end=true,auto_renew=false,updated_at=now() WHERE user_id=$1`, userID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO audit_logs(id,actor_id,action,entity,entity_id) VALUES($1,$2,'cancel_at_period_end','subscription',$2)`, uuid.NewString(), userID)
	if err != nil {
		return err
	}
	return tx.Commit()
}

func (r *PostgresRepository) BillingState(userID string) (map[string]any, error) {
	var plan, mode, status string
	var expiry *time.Time
	var parent *string
	var canceled,autoRenew bool
	err := r.db.QueryRow(`SELECT plan,COALESCE(billing_mode,'monthly'),subscription_status,plan_expires_at,parent_user_id,cancel_at_period_end,auto_renew FROM user_subscriptions WHERE user_id=$1`, userID).Scan(&plan, &mode, &status, &expiry, &parent, &canceled, &autoRenew)
	if errors.Is(err, sql.ErrNoRows) {
		return map[string]any{"plan": "", "autoRenew": false}, nil
	}
	if err != nil {
		return nil, err
	}
	quote, _ := domain.QuoteBilling(domain.Plan(plan),mode)
	return map[string]any{"quote":quote,"plan": plan, "mode": mode, "status": status, "expiresAt": expiry, "parentUserId": parent, "cancelAtPeriodEnd": canceled, "autoRenew": autoRenew}, nil
}

func (r *PostgresRepository) PendingBillingProviderIDs() ([]string, error) {
	rows, err := r.db.Query(`SELECT wompi_transaction_id FROM transactions WHERE status='PENDING' AND wompi_transaction_id IS NOT NULL ORDER BY updated_at LIMIT 100`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()
	ids := []string{}
	for rows.Next() {
		var id string
		if err = rows.Scan(&id); err != nil {
			return nil, err
		}
		ids = append(ids, id)
	}
	return ids, rows.Err()
}

