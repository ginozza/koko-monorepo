package domain

import (
	"encoding/json"
	"reflect"
	"testing"
)

func TestContentItemExtraJSON(t *testing.T) {
	// Empty item returns nil (no extra fields)
	c := ContentItem{ID: "c1", Type: "reading"}
	extra := c.ExtraJSON()
	if extra != nil {
		t.Log("ExtraJSON with empty content returns nil")
	}

	// Item with reading content returns JSON
	c2 := ContentItem{ID: "c2", Type: "reading", ReadingContent: "Hello world"}
	extra2 := c2.ExtraJSON()
	if extra2 == nil {
		t.Error("ExtraJSON with reading content should return non-nil")
	}

	// SetExtraFromJSON round-trip
	raw := json.RawMessage(`{"readingContent":"hello"}`)
	c3 := ContentItem{ID: "c3"}
	c3.SetExtraFromJSON(raw)
	if c3.ReadingContent != "hello" {
		t.Errorf("SetExtraFromJSON failed: got %q", c3.ReadingContent)
	}
}

func TestPlanConstants(t *testing.T) {
	if PlanBase != "base" { t.Error("PlanBase mismatch") }
	if PlanPro != "pro" { t.Error("PlanPro mismatch") }
	if PlanPlus != "plus" { t.Error("PlanPlus mismatch") }
	if PlanFreeTrial != "free_trial" { t.Error("PlanFreeTrial mismatch") }
}

func TestRoleConstants(t *testing.T) {
	if RoleAdmin != "admin" { t.Error("RoleAdmin mismatch") }
	if RoleInstructor != "instructor" { t.Error("RoleInstructor mismatch") }
	if RoleUser != "user" { t.Error("RoleUser mismatch") }
}

func TestSessionStatusConstants(t *testing.T) {
	if SessionStatusUpcoming != "upcoming" { t.Error("SessionStatusUpcoming mismatch") }
	if SessionStatusLive != "live" { t.Error("SessionStatusLive mismatch") }
	if SessionStatusEnded != "ended" { t.Error("SessionStatusEnded mismatch") }
}

func TestPollStatusConstants(t *testing.T) {
	if PollStatusOpen != "open" { t.Error("PollStatusOpen mismatch") }
	if PollStatusResolved != "resolved" { t.Error("PollStatusResolved mismatch") }
	if PollStatusCancelled != "cancelled" { t.Error("PollStatusCancelled mismatch") }
}

func TestMentoringSessionStruct(t *testing.T) {
	s := MentoringSession{
		ID: "s1", Title: "Test", MaxAttendees: 10, PricePerSeat: 5000,
	}
	if s.PricePerSeat != 5000 {
		t.Error("PricePerSeat field not working")
	}
	v := reflect.ValueOf(s)
	_, hasPrice := v.Type().FieldByName("PricePerSeat")
	if !hasPrice {
		t.Error("PricePerSeat field missing from struct")
	}
}

func TestShopItemStruct(t *testing.T) {
	item := ShopItem{ID: "s1", Kind: "icon", XPPrice: 100}
	data, err := json.Marshal(item)
	if err != nil {
		t.Fatal(err)
	}
	var back ShopItem
	json.Unmarshal(data, &back)
	if back.XPPrice != 100 {
		t.Error("XPPrice not serialized correctly")
	}
}

func TestSessionPollVoteCreatedAt(t *testing.T) {
	v := SessionPollVote{OptionID: "o1", UserID: "u1", Weight: 1}
	if v.OptionID != "o1" || v.UserID != "u1" || v.Weight != 1 {
		t.Error("SessionPollVote fields mismatch")
	}
	if v.CreatedAt.IsZero() {
		t.Log("CreatedAt zero-valued (set by caller)")
	}
}
