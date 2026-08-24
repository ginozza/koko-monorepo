package repository

import (
	"koko/api/internal/domain"
)

func (r *PostgresRepository) ListPublishedLegalDocuments() []domain.LegalDocument {
	rows, err := r.db.Query(`
		SELECT document_type, version, title, document_url, content_hash, effective_at, requires_reacceptance
		FROM legal_documents
		WHERE status = 'published' AND effective_at <= NOW()
		ORDER BY document_type ASC
	`)
	if err != nil {
		return nil
	}
	defer rows.Close()

	documents := make([]domain.LegalDocument, 0)
	for rows.Next() {
		var document domain.LegalDocument
		if err := rows.Scan(
			&document.DocumentType,
			&document.Version,
			&document.Title,
			&document.DocumentURL,
			&document.ContentHash,
			&document.EffectiveAt,
			&document.RequiresReacceptance,
		); err == nil {
			documents = append(documents, document)
		}
	}
	return documents
}

func (r *PostgresRepository) GetLegalDocument(documentType domain.LegalDocumentType, version string) (domain.LegalDocument, bool) {
	var document domain.LegalDocument
	err := r.db.QueryRow(`
		SELECT document_type, version, title, document_url, content_hash, effective_at, requires_reacceptance
		FROM legal_documents
		WHERE document_type = $1 AND version = $2 AND status = 'published' AND effective_at <= NOW()
	`, documentType, version).Scan(
		&document.DocumentType,
		&document.Version,
		&document.Title,
		&document.DocumentURL,
		&document.ContentHash,
		&document.EffectiveAt,
		&document.RequiresReacceptance,
	)
	if err != nil {
		return domain.LegalDocument{}, false
	}
	return document, true
}

func (r *PostgresRepository) SaveLegalAcceptance(acceptance domain.LegalAcceptance) error {
	_, err := r.db.Exec(`
		INSERT INTO user_legal_acceptances (
			user_id, document_type, document_version, content_hash, accepted_at, source, ip_hash, user_agent
		) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
	`,
		acceptance.UserID,
		acceptance.DocumentType,
		acceptance.Version,
		acceptance.ContentHash,
		acceptance.AcceptedAt,
		acceptance.Source,
		acceptance.IPHash,
		acceptance.UserAgent,
	)
	return err
}

func (r *PostgresRepository) ListUserLegalAcceptances(userID string) []domain.LegalAcceptance {
	rows, err := r.db.Query(`
		SELECT user_id, document_type, document_version, content_hash, accepted_at, source, ip_hash, user_agent
		FROM user_legal_acceptances
		WHERE user_id = $1
		ORDER BY accepted_at DESC, id DESC
	`, userID)
	if err != nil {
		return nil
	}
	defer rows.Close()

	acceptances := make([]domain.LegalAcceptance, 0)
	for rows.Next() {
		var acceptance domain.LegalAcceptance
		if err := rows.Scan(
			&acceptance.UserID,
			&acceptance.DocumentType,
			&acceptance.Version,
			&acceptance.ContentHash,
			&acceptance.AcceptedAt,
			&acceptance.Source,
			&acceptance.IPHash,
			&acceptance.UserAgent,
		); err == nil {
			acceptances = append(acceptances, acceptance)
		}
	}
	return acceptances
}
