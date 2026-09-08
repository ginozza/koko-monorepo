package repository

import (
	"database/sql"
	"errors"
	"github.com/google/uuid"
	"time"
)

func (r *PostgresRepository) StartBillingTrial(userID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var started, expires *time.Time
	if err = tx.QueryRow(`SELECT trial_started_at,trial_expires_at FROM users WHERE id=$1 FOR UPDATE`, userID).Scan(&started, &expires); err != nil {
		return err
	}
	var plan string
	err = tx.QueryRow(`SELECT plan FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, userID).Scan(&plan)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if plan != "" && plan != "free_trial" {
		return errors.New("la prueba no puede reemplazar una membresía de pago")
	}
	if started != nil {
		if plan == "free_trial" {
			return nil
		}
		return errors.New("esta cuenta ya utilizó la prueba gratuita")
	}
	now := time.Now().UTC()
	end := now.Add(30 * 24 * time.Hour)
	_, err = tx.Exec(`UPDATE users SET trial_started_at=$2,trial_expires_at=$3 WHERE id=$1`, userID, now, end)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO user_subscriptions(user_id,plan,plan_expires_at,trial_sandbox_completed) VALUES($1,'free_trial',$2,false) ON CONFLICT(user_id) DO UPDATE SET plan='free_trial',plan_expires_at=$2`, userID, end)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	r.invalidateBillingUsers(userID)
	return nil
}

func (r *PostgresRepository) RedeemBillingInvite(userID, code string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var payer, id, status string
	if err = tx.QueryRow(`SELECT id,payer_user_id,status FROM subscription_invites WHERE invite_code=$1`, code).Scan(&id, &payer, &status); err != nil {
		return errors.New("código de invitación inválido")
	}
	if payer == userID {
		return errors.New("no puedes usar tu propia invitación")
	}
	// All operations on seats serialize through the payer's user row.
	var locked string
	if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, payer).Scan(&locked); err != nil {
		return err
	}
	if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, userID).Scan(&locked); err != nil {
		return err
	}
	if err = tx.QueryRow(`SELECT status FROM subscription_invites WHERE id=$1 FOR UPDATE`, id).Scan(&status); err != nil {
		return err
	}
	if status != "pending" {
		return errors.New("la invitación ya fue utilizada")
	}
	var plan, mode, subStatus string
	var expiry *time.Time
	var total int
	var canceled bool
	err = tx.QueryRow(`SELECT plan,billing_mode,subscription_status,plan_expires_at,seats_total,cancel_at_period_end FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, payer).Scan(&plan, &mode, &subStatus, &expiry, &total, &canceled)
	if err != nil || mode != "duo" || subStatus != "active" || expiry == nil || !expiry.After(time.Now()) || canceled {
		return errors.New("el plan Dúo no está disponible")
	}
	var used int
	if err = tx.QueryRow(`SELECT count(*) FROM user_subscriptions WHERE parent_user_id=$1`, payer).Scan(&used); err != nil {
		return err
	}
	if used+1 >= total {
		return errors.New("el plan Dúo no tiene cupos disponibles")
	}
	var guestPlan string
	var guestExpiry *time.Time
	var parent *string
	err = tx.QueryRow(`SELECT plan,plan_expires_at,parent_user_id FROM user_subscriptions WHERE user_id=$1 FOR UPDATE`, userID).Scan(&guestPlan, &guestExpiry, &parent)
	if err != nil && !errors.Is(err, sql.ErrNoRows) {
		return err
	}
	if parent != nil || (guestPlan != "" && guestPlan != "free_trial" && (guestExpiry == nil || guestExpiry.After(time.Now()))) {
		return errors.New("ya tienes una membresía de pago activa")
	}
	_, err = tx.Exec(`INSERT INTO user_subscriptions(user_id,plan,plan_expires_at,subscription_status,billing_mode,parent_user_id,seats_total,seats_used) VALUES($1,$2,$3,'active','duo',$4,1,1) ON CONFLICT(user_id) DO UPDATE SET plan=$2,plan_expires_at=$3,subscription_status='active',billing_mode='duo',parent_user_id=$4,wompi_subscription_id=NULL,payment_source_id=NULL,updated_at=now()`, userID, plan, expiry, payer)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`UPDATE user_subscriptions SET seats_used=$2,updated_at=now() WHERE user_id=$1`, payer, used+2)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`UPDATE subscription_invites SET status='redeemed',redeemed_by=$2,updated_at=now() WHERE id=$1`, id, userID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO audit_logs(id,actor_id,action,entity,entity_id) VALUES($1,$2,'duo_invite_redeemed','subscription',$3)`, uuid.NewString(), userID, payer)
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	r.invalidateBillingUsers(payer)
	r.invalidateBillingUsers(userID)
	return nil
}

func (r *PostgresRepository) LeaveBillingDuo(userID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var payer *string
	if err = tx.QueryRow(`SELECT parent_user_id FROM user_subscriptions WHERE user_id=$1`, userID).Scan(&payer); err != nil || payer == nil {
		return errors.New("no eres invitado de un plan Dúo")
	}
	var locked string
	if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, *payer).Scan(&locked); err != nil {
		return err
	}
	if err = tx.QueryRow(`SELECT id FROM users WHERE id=$1 FOR UPDATE`, userID).Scan(&locked); err != nil {
		return err
	}
	result, err := tx.Exec(`DELETE FROM user_subscriptions WHERE user_id=$1 AND parent_user_id=$2`, userID, *payer)
	if err != nil {
		return err
	}
	count, _ := result.RowsAffected()
	if count != 1 {
		return errors.New("el cupo ya fue liberado")
	}
	_, err = tx.Exec(`UPDATE user_subscriptions SET seats_used=1+(SELECT count(*) FROM user_subscriptions WHERE parent_user_id=$1),updated_at=now() WHERE user_id=$1`, *payer)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`INSERT INTO subscription_invites(id,payer_user_id,invite_code,status) SELECT $1,$2,$3,'pending' WHERE EXISTS(SELECT 1 FROM user_subscriptions WHERE user_id=$2 AND billing_mode='duo' AND plan_expires_at>now() AND NOT cancel_at_period_end) ON CONFLICT DO NOTHING`, uuid.NewString(), *payer, "DUO-"+uuid.NewString())
	if err != nil {
		return err
	}
	if err = tx.Commit(); err != nil {
		return err
	}
	r.invalidateBillingUsers(userID)
	r.invalidateBillingUsers(*payer)
	return nil
}

func (r *PostgresRepository) bookSessionAtomic(userID, sessionID string) error {
	tx, err := r.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()
	var max, current int
	var status string
	var scheduled time.Time
	if err = tx.QueryRow(`SELECT max_attendees,current_attendees,status,scheduled_at FROM mentoring_sessions WHERE id=$1 FOR UPDATE`, sessionID).Scan(&max, &current, &status, &scheduled); err != nil {
		return err
	}
	var reserved int
	if err = tx.QueryRow(`SELECT count(*) FROM mentoring_payment_holds WHERE session_id=$1 AND expires_at>now()`, sessionID).Scan(&reserved); err != nil {
		return err
	}
	var booked bool
	if err = tx.QueryRow(`SELECT EXISTS(SELECT 1 FROM mentoring_bookings WHERE user_id=$1 AND session_id=$2)`, userID, sessionID).Scan(&booked); err != nil {
		return err
	}
	if booked {
		return nil
	}
	if status != "upcoming" || !scheduled.After(time.Now()) || current+reserved >= max {
		return errors.New("la sesión no tiene cupos disponibles")
	}
	_, err = tx.Exec(`INSERT INTO mentoring_bookings(user_id,session_id) VALUES($1,$2)`, userID, sessionID)
	if err != nil {
		return err
	}
	_, err = tx.Exec(`UPDATE mentoring_sessions SET current_attendees=current_attendees+1 WHERE id=$1`, sessionID)
	if err != nil {
		return err
	}
	return tx.Commit()
}
