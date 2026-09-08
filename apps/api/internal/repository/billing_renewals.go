package repository

import (
 "database/sql"
 "errors"
 "strconv"
 "time"
 "github.com/google/uuid"
 "koko/api/internal/domain"
)

func(r *PostgresRepository) EnableBillingRenewal(userID string,source int,kind string,amount int,mode string)error{
 tx,err:=r.db.Begin();if err!=nil{return err};defer tx.Rollback()
 var id string;if err=tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`,userID).Scan(&id);err!=nil{return err}
 var plan domain.Plan;var storedMode string;var expiry *time.Time;var parent *string
 if err=tx.QueryRow(`SELECT plan,billing_mode,plan_expires_at,parent_user_id FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`,userID).Scan(&plan,&storedMode,&expiry,&parent);err!=nil{return errors.New("primero debes adquirir un plan")}
 if parent!=nil||expiry==nil||!expiry.After(time.Now()){return errors.New("necesitas una membresía propia vigente")}
 quote,err:=domain.QuoteBilling(plan,storedMode);if err!=nil{return err};if quote.Mode!=mode||quote.AmountInCents!=amount{return errors.New("la cotización cambió; revisa y autoriza nuevamente")}
 _,err=tx.Exec(`INSERT INTO billing_consents(id,user_id,source_id,source_type,amount_in_cents,billing_mode,period_months,version) VALUES($1,$2,$3,$4,$5,$6,$7,'renewal-v1')`,uuid.NewString(),userID,strconv.Itoa(source),kind,amount,mode,quote.Months);if err!=nil{return err}
 _,err=tx.Exec(`UPDATE user_subscriptions SET auto_renew=true,cancel_at_period_end=false,payment_source_id=$2,renewal_source_type=$3,renewal_amount_in_cents=$4,renewal_consent_at=now(),updated_at=now() WHERE user_id=$1`,userID,strconv.Itoa(source),kind,amount);if err!=nil{return err}
 return tx.Commit()
}

type RenewalCharge struct{Transaction domain.Transaction;Email string;SourceID int;SourceType string}

// ClaimDueRenewal records dispatch BEFORE making any external request. An
// ambiguous timeout is never retried as another charge; it requires reconciliation.
func(r *PostgresRepository) ClaimDueRenewal()(*RenewalCharge,error){
 tx,err:=r.db.Begin();if err!=nil{return nil,err};defer tx.Rollback()
 var userID,email string
 err=tx.QueryRow(`SELECT u.id,u.email FROM users u JOIN user_subscriptions s ON s.user_id=u.id WHERE u.is_active AND s.parent_user_id IS NULL AND s.auto_renew AND NOT s.cancel_at_period_end AND s.plan_expires_at<=now() AND s.renewal_consent_at IS NOT NULL AND s.payment_source_id IS NOT NULL AND NOT EXISTS(SELECT 1 FROM billing_renewals b WHERE b.user_id=u.id AND b.period_end=s.plan_expires_at) ORDER BY s.plan_expires_at FOR UPDATE OF u SKIP LOCKED LIMIT 1`).Scan(&userID,&email)
 if errors.Is(err,sql.ErrNoRows){return nil,nil};if err!=nil{return nil,err}
 var plan domain.Plan;var mode,source,kind string;var amount int;var expiry time.Time;var enabled,canceled bool
 err=tx.QueryRow(`SELECT plan,billing_mode,payment_source_id,renewal_source_type,renewal_amount_in_cents,plan_expires_at,auto_renew,cancel_at_period_end FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`,userID).Scan(&plan,&mode,&source,&kind,&amount,&expiry,&enabled,&canceled);if err!=nil{return nil,err}
 if !enabled||canceled||expiry.After(time.Now()){return nil,nil}
 sourceID,err:=strconv.Atoi(source);if err!=nil||sourceID<=0{return nil,errors.New("fuente de pago de renovación inválida")}
 months:=1;if mode=="semester"{months=6}
 now:=time.Now().UTC();t:=domain.Transaction{ID:uuid.NewString(),Reference:uuid.NewString(),UserID:userID,Plan:plan,AmountInCents:amount,AmountCOP:amount/100,Currency:"COP",BillingMode:mode,PeriodMonths:months,PaymentType:"subscription",Status:"PENDING",CreatedAt:now}
 _,err=tx.Exec(`INSERT INTO transactions(id,user_id,reference,amount_cop,amount_in_cents,currency,plan,status,payment_type,billing_mode,period_months,fulfillment_status,created_at,updated_at) VALUES($1,$2,$3,$4,$5,'COP',$6,'PENDING','subscription',$7,$8,'renewal_dispatched',$9,$9)`,t.ID,userID,t.Reference,t.AmountCOP,amount,plan,mode,months,now);if err!=nil{return nil,err}
 _,err=tx.Exec(`INSERT INTO billing_renewals(user_id,period_end,reference,dispatch_state) VALUES($1,$2,$3,'dispatched')`,userID,expiry,t.Reference);if err!=nil{return nil,err}
 if err=tx.Commit();err!=nil{return nil,err};return &RenewalCharge{Transaction:t,Email:email,SourceID:sourceID,SourceType:kind},nil
}

func(r *PostgresRepository) MarkRenewalUncertain(reference string)error{
 _,err:=r.db.Exec(`UPDATE transactions SET fulfillment_status='renewal_uncertain',updated_at=now() WHERE reference=$1 AND applied_at IS NULL`,reference);return err
}

func(r *PostgresRepository) RecordRenewalProvider(reference,id string)error{
 _,err:=r.db.Exec(`UPDATE transactions SET wompi_transaction_id=$2,updated_at=now() WHERE reference=$1 AND (wompi_transaction_id IS NULL OR wompi_transaction_id=$2)`,reference,id);return err
}
