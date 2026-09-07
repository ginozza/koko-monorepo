package usecase

import (
	"errors"
	"testing"

	"koko/api/internal/domain"
	"koko/api/internal/repository"
)

type failingDeletionRepository struct{ *repository.MockRepository }

func (r *failingDeletionRepository) HardDeleteUser(string) (bool, error) {
	return false, errors.New("foreign key constraint")
}

func TestAccountDeletionFailureIsNotReportedAsMissingUser(t *testing.T) {
	svc := setupService()
	repo := svc.repo.(*repository.MockRepository)
	repo.SaveUser(domain.User{ID: "admin", Role: domain.RoleAdmin})
	repo.SaveUser(domain.User{ID: "student", Role: domain.RoleUser})
	svc.repo = &failingDeletionRepository{repo}
	before := len(repo.ListAuditLogs())
	err := svc.PermanentlyDeleteUserAccount("admin", "student")
	if !errors.Is(err, ErrAccountDeletionFailed) {
		t.Fatalf("expected deletion failure, got %v", err)
	}
	if _, ok := repo.GetUser("student"); !ok {
		t.Error("student removed after failed deletion")
	}
	if len(repo.ListAuditLogs()) != before {
		t.Error("failed deletion recorded as success")
	}
}
