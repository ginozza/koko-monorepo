package usecase

import (
	"testing"

	"koko/api/internal/domain"
	"koko/api/internal/repository"
)

func TestAcceptCurrentLegalDocumentsStoresVersionedEvidence(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["user-legal"] = domain.User{ID: "user-legal", Email: "legal@example.com"}

	err := svc.AcceptCurrentLegalDocuments("user-legal", domain.LegalAcceptanceInput{
		TermsVersion:   "2026-08-v1",
		PrivacyVersion: "2026-08-v1",
		Source:         "test",
		IPHash:         "ip-hash",
		UserAgent:      "test-agent",
	})
	if err != nil {
		t.Fatalf("accept legal documents: %v", err)
	}

	if len(repo.LegalAcceptances) != 2 {
		t.Fatalf("expected 2 acceptance records, got %d", len(repo.LegalAcceptances))
	}
	for _, acceptance := range repo.LegalAcceptances {
		if acceptance.Version != "2026-08-v1" || acceptance.ContentHash == "" {
			t.Fatalf("acceptance did not preserve document evidence: %+v", acceptance)
		}
		if acceptance.Source != "test" || acceptance.IPHash != "ip-hash" || acceptance.UserAgent != "test-agent" {
			t.Fatalf("acceptance did not preserve request evidence: %+v", acceptance)
		}
	}

	user, ok := repo.GetUser("user-legal")
	if !ok || user.AcceptedTermsVersion != "2026-08-v1" || user.AcceptedPrivacyVersion != "2026-08-v1" || user.ConsentTimestamp == nil {
		t.Fatalf("user legal summary was not updated: %+v", user)
	}
}

func TestRequiredLegalDocumentsClearsAfterAcceptance(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.Users["user-legal"] = domain.User{ID: "user-legal"}

	terms := repo.LegalDocuments["terms:2026-08-v1"]
	terms.RequiresReacceptance = true
	repo.LegalDocuments["terms:2026-08-v1"] = terms

	if got := svc.RequiredLegalDocuments("user-legal"); len(got) != 1 || got[0].DocumentType != domain.LegalDocumentTerms {
		t.Fatalf("expected terms to require reacceptance, got %+v", got)
	}

	err := svc.AcceptCurrentLegalDocuments("user-legal", domain.LegalAcceptanceInput{
		TermsVersion:   "2026-08-v1",
		PrivacyVersion: "2026-08-v1",
	})
	if err != nil {
		t.Fatalf("accept legal documents: %v", err)
	}
	if got := svc.RequiredLegalDocuments("user-legal"); len(got) != 0 {
		t.Fatalf("expected reacceptance requirement to clear, got %+v", got)
	}
}

func TestValidateLegalAcceptanceRejectsMissingOrUnknownVersions(t *testing.T) {
	svc := setupService()

	if _, err := svc.ValidateLegalAcceptance(domain.LegalAcceptanceInput{TermsVersion: "2026-08-v1"}); err == nil {
		t.Fatal("expected missing privacy version to be rejected")
	}
	if _, err := svc.ValidateLegalAcceptance(domain.LegalAcceptanceInput{
		TermsVersion:   "not-published",
		PrivacyVersion: "2026-08-v1",
	}); err == nil {
		t.Fatal("expected an unknown terms version to be rejected")
	}
}
