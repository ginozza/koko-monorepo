export type LegalDocument = {
  type: "terms" | "privacy";
  version: string;
  title: string;
  url: string;
  contentHash: string;
  effectiveAt: string;
  requiresReacceptance: boolean;
};

export const legalDocumentByType = (
  documents: LegalDocument[],
  type: LegalDocument["type"],
) => documents.find((document) => document.type === type);
