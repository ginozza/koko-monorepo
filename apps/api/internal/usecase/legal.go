package usecase

import (
	"errors"
	"strings"
	"time"

	"koko/api/internal/domain"
)

func (s *PlatformService) ListPublishedLegalDocuments() []domain.LegalDocument {
	return s.repo.ListPublishedLegalDocuments()
}

func (s *PlatformService) ValidateLegalAcceptance(input domain.LegalAcceptanceInput) ([]domain.LegalDocument, error) {
	requested := map[domain.LegalDocumentType]string{
		domain.LegalDocumentTerms:   strings.TrimSpace(input.TermsVersion),
		domain.LegalDocumentPrivacy: strings.TrimSpace(input.PrivacyVersion),
	}

	documents := make([]domain.LegalDocument, 0, len(requested))
	for _, documentType := range []domain.LegalDocumentType{domain.LegalDocumentTerms, domain.LegalDocumentPrivacy} {
		version := requested[documentType]
		if version == "" {
			return nil, errors.New("debes aceptar los documentos legales vigentes")
		}
		document, ok := s.repo.GetLegalDocument(documentType, version)
		if !ok {
			return nil, errors.New("la versión de los documentos legales ya no está vigente")
		}
		documents = append(documents, document)
	}
	return documents, nil
}

func (s *PlatformService) recordLegalAcceptances(user *domain.User, input domain.LegalAcceptanceInput) error {
	documents, err := s.ValidateLegalAcceptance(input)
	if err != nil {
		return err
	}

	now := time.Now().UTC()
	for _, document := range documents {
		if err := s.repo.SaveLegalAcceptance(domain.LegalAcceptance{
			UserID:       user.ID,
			DocumentType: document.DocumentType,
			Version:      document.Version,
			ContentHash:  document.ContentHash,
			AcceptedAt:   now,
			Source:       input.Source,
			IPHash:       input.IPHash,
			UserAgent:    input.UserAgent,
		}); err != nil {
			return err
		}
		switch document.DocumentType {
		case domain.LegalDocumentTerms:
			user.AcceptedTermsVersion = document.Version
		case domain.LegalDocumentPrivacy:
			user.AcceptedPrivacyVersion = document.Version
		}
	}
	user.ConsentTimestamp = &now
	s.repo.SaveUser(*user)
	return nil
}

func (s *PlatformService) AcceptCurrentLegalDocuments(userID string, input domain.LegalAcceptanceInput) error {
	user, ok := s.repo.GetUser(userID)
	if !ok {
		return errors.New("usuario no encontrado")
	}
	if strings.TrimSpace(input.Source) == "" {
		input.Source = "reacceptance"
	}
	if err := s.recordLegalAcceptances(&user, input); err != nil {
		return err
	}
	s.audit(user.ID, "legal_documents_accepted", "user", user.ID)
	return nil
}

func (s *PlatformService) RequiredLegalDocuments(userID string) []domain.LegalDocument {
	accepted := make(map[string]bool)
	for _, acceptance := range s.repo.ListUserLegalAcceptances(userID) {
		accepted[string(acceptance.DocumentType)+":"+acceptance.Version] = true
	}

	required := make([]domain.LegalDocument, 0)
	for _, document := range s.repo.ListPublishedLegalDocuments() {
		if document.RequiresReacceptance && !accepted[string(document.DocumentType)+":"+document.Version] {
			required = append(required, document)
		}
	}
	return required
}

func (s *PlatformService) RequiresLegalReacceptance(userID string) bool {
	return len(s.RequiredLegalDocuments(userID)) > 0
}
