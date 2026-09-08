package domain

import (
	"errors"
	"time"
)

type BillingQuote struct {
	Plan          Plan   `json:"plan"`
	Mode          string `json:"mode"`
	AmountInCents int    `json:"amountInCents"`
	Currency      string `json:"currency"`
	Months        int    `json:"months"`
	Seats         int    `json:"seats"`
}

func QuoteBilling(plan Plan, mode string) (BillingQuote, error) {
	prices := map[Plan]int{PlanBase: 14900, PlanPro: 59000, PlanPlus: 89000}
	price, ok := prices[plan]
	if !ok {
		return BillingQuote{}, errors.New("plan inválido")
	}
	if plan == PlanPlus {
		return BillingQuote{}, errors.New("el plan Plus todavía no está disponible")
	}
	q := BillingQuote{Plan: plan, Mode: mode, Currency: "COP", Months: 1, Seats: 1, AmountInCents: price * 100}
	switch mode {
	case "monthly":
	case "semester":
		q.Months = 6
		q.AmountInCents = price * 90 * 6
	case "duo":
		q.Seats = 2
		q.AmountInCents = price * 80 * 2
	default:
		return BillingQuote{}, errors.New("modalidad inválida")
	}
	return q, nil
}

// AddBillingMonths clamps month-end instead of overflowing into another month.
func AddBillingMonths(start time.Time, months int) time.Time {
	first := time.Date(start.Year(), start.Month()+time.Month(months), 1, start.Hour(), start.Minute(), start.Second(), start.Nanosecond(), start.Location())
	day := start.Day()
	last := first.AddDate(0, 1, -1).Day()
	if day > last {
		day = last
	}
	return first.AddDate(0, 0, day-1)
}

type VerifiedPayment struct {
	ID              string     `json:"id"`
	Reference       string     `json:"reference"`
	Status          string     `json:"status"`
	AmountInCents   int        `json:"amount_in_cents"`
	Currency        string     `json:"currency"`
	FinalizedAt     *time.Time `json:"finalized_at"`
	PaymentSourceID *int       `json:"payment_source_id"`
}
