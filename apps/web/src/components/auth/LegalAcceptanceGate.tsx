import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { csrfHeaders } from "@/lib/csrf";
import { legalDocumentByType, type LegalDocument } from "@/lib/legal";
import { useAuth } from "@/contexts/AuthContext";

type LegalStatus = {
  documents: LegalDocument[];
  requiredDocuments: LegalDocument[];
};

export const LegalAcceptanceGate = () => {
  const { user } = useAuth();
  const [status, setStatus] = useState<LegalStatus | null>(null);
  const [accepted, setAccepted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user) {
      setStatus(null);
      return;
    }

    let active = true;
    const loadStatus = async () => {
      try {
        const response = await fetch("/api/legal/acceptance-status", { credentials: "include" });
        if (!response.ok) return;
        const payload = await response.json() as LegalStatus;
        if (active && payload.requiredDocuments?.length) setStatus(payload);
      } catch {
        // The backend remains the enforcement point if this request cannot complete.
      }
    };
    void loadStatus();
    return () => { active = false; };
  }, [user]);

  if (!status) return null;

  const terms = legalDocumentByType(status.documents, "terms");
  const privacy = legalDocumentByType(status.documents, "privacy");

  const submit = async () => {
    if (!accepted || !terms || !privacy) return;
    setSubmitting(true);
    setError("");
    try {
      const response = await fetch("/api/legal/acceptances", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ termsVersion: terms.version, privacyVersion: privacy.version }),
      });
      if (!response.ok) throw new Error();
      setStatus(null);
    } catch {
      setError("No pudimos registrar tu aceptación. Intenta nuevamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] grid place-items-center bg-black/65 p-4" role="dialog" aria-modal="true" aria-labelledby="legal-title">
      <section className="w-full max-w-lg rounded-xl border border-border bg-background p-6 shadow-2xl">
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-primary">Actualización legal</p>
        <h2 id="legal-title" className="mt-2 text-2xl font-semibold text-foreground">Necesitamos tu aceptación</h2>
        <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
          Actualizamos los documentos que rigen el uso de Koko. Revísalos y acepta las versiones vigentes para continuar.
        </p>
        <ul className="mt-5 space-y-3 text-sm">
          {status.requiredDocuments.map((document) => (
            <li key={document.type} className="rounded-lg border border-border/70 p-3">
              <Link to={document.url} target="_blank" className="font-medium text-primary underline underline-offset-2">
                {document.title}
              </Link>
              <p className="mt-1 text-xs text-muted-foreground">Versión {document.version}</p>
            </li>
          ))}
        </ul>
        <label className="mt-5 flex cursor-pointer items-start gap-3 text-sm leading-relaxed text-foreground/85">
          <input
            type="checkbox"
            checked={accepted}
            onChange={(event) => setAccepted(event.target.checked)}
            className="mt-0.5 h-4 w-4 accent-primary"
          />
          <span>He leído y acepto los documentos legales vigentes indicados arriba.</span>
        </label>
        {error ? <p className="mt-3 text-sm text-destructive">{error}</p> : null}
        <Button className="mt-6 w-full" disabled={!accepted || submitting || !terms || !privacy} onClick={submit}>
          {submitting ? "Guardando..." : "Aceptar y continuar"}
        </Button>
      </section>
    </div>
  );
};
