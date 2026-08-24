package http

import (
	"testing"
	"time"

	"koko/api/internal/domain"
)

func TestLabUnlockStatusProDailyLimitUsesBogotaDay(t *testing.T) {
	bogota, err := time.LoadLocation("America/Bogota")
	if err != nil {
		t.Fatal(err)
	}
	now := time.Date(2026, time.August, 24, 18, 0, 0, 0, bogota)
	dayStart := time.Date(2026, time.August, 24, 0, 0, 0, 0, bogota)
	unlocks := make([]domain.UserLabUnlock, 0, labProDailyUnlockLimit+1)
	for i := 0; i < labProDailyUnlockLimit; i++ {
		unlocks = append(unlocks, domain.UserLabUnlock{UnlockedAt: dayStart.Add(time.Duration(i+1) * time.Hour)})
	}
	unlocks = append(unlocks, domain.UserLabUnlock{UnlockedAt: dayStart.Add(-time.Hour)})

	status := labUnlockStatus(domain.PlanPro, unlocks, now)
	if status.canUnlock {
		t.Fatal("expected Pro plan to be blocked after 10 same-day unlocks")
	}
	if status.dailyLimit == nil || *status.dailyLimit != labProDailyUnlockLimit {
		t.Fatalf("expected daily limit %d, got %#v", labProDailyUnlockLimit, status.dailyLimit)
	}
	if status.unlocksRemaining == nil || *status.unlocksRemaining != 0 {
		t.Fatalf("expected zero remaining unlocks, got %#v", status.unlocksRemaining)
	}
	if status.nextUnlock == nil || !status.nextUnlock.Equal(dayStart.AddDate(0, 0, 1)) {
		t.Fatalf("expected next unlock at next Bogota midnight, got %#v", status.nextUnlock)
	}
}

func TestLabUnlockStatusPlusIsUnlimited(t *testing.T) {
	now := time.Date(2026, time.August, 24, 18, 0, 0, 0, time.UTC)
	unlocks := make([]domain.UserLabUnlock, labProDailyUnlockLimit+5)
	for i := range unlocks {
		unlocks[i] = domain.UserLabUnlock{UnlockedAt: now.Add(-time.Duration(i) * time.Hour)}
	}

	status := labUnlockStatus(domain.PlanPlus, unlocks, now)
	if !status.canUnlock {
		t.Fatal("expected Plus plan to remain unlimited")
	}
	if status.dailyLimit != nil || status.unlocksRemaining != nil || status.nextUnlock != nil {
		t.Fatalf("expected no quota metadata for Plus, got %#v", status)
	}
}
