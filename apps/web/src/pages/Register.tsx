import { useEffect, useRef, useState } from "react";
import KokoLogo from "@/components/ui/KokoLogo";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { clearBillingState, setBillingRequired } from "@/lib/billing";
import { STRONG_PASSWORD_HINT, validateStrongPassword } from "@/lib/password";
import { translateApiError } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { legalDocumentByType, type LegalDocument } from "@/lib/legal";

declare global {
  interface Window {
    google?: {
      accounts?: {
        id?: {
          initialize: (config: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (parent: HTMLElement, options: Record<string, string>) => void;
        };
      };
    };
  }
}

const API_URL = "/api";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const Register = () => {
  const navigate = useNavigate();
  const { refreshUser } = useAuth();
  const googleButtonRef = useRef<HTMLDivElement | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [googleFailed, setGoogleFailed] = useState(false);
  const [error, setError] = useState("");
  const [birthDay, setBirthDay] = useState("");
  const [birthMonth, setBirthMonth] = useState("");
  const [birthYear, setBirthYear] = useState("");
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [acceptedPrivacy, setAcceptedPrivacy] = useState(false);
  const [legalDocuments, setLegalDocuments] = useState<LegalDocument[]>([]);
  const [legalDocumentsLoading, setLegalDocumentsLoading] = useState(true);
  const termsDocument = legalDocumentByType(legalDocuments, "terms");
  const privacyDocument = legalDocumentByType(legalDocuments, "privacy");

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          navigate("/dashboard", { replace: true });
        }
      } catch {
        // Ignore silent auth check failures.
      }
    };

    void checkSession();
  }, [navigate]);

  useEffect(() => {
    const loadLegalDocuments = async () => {
      try {
        const response = await fetch(API_URL + "/legal/documents");
        if (!response.ok) throw new Error("No se pudieron cargar los documentos legales.");
        const payload = await response.json() as { documents?: LegalDocument[] };
        const documents = payload.documents || [];
        if (!legalDocumentByType(documents, "terms") || !legalDocumentByType(documents, "privacy")) {
          throw new Error("Faltan documentos legales vigentes.");
        }
        setLegalDocuments(documents);
      } catch {
        setError("No se pudieron cargar los documentos legales. Recarga la página para continuar.");
      } finally {
        setLegalDocumentsLoading(false);
      }
    };
    void loadLegalDocuments();
  }, []);

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) {
      return;
    }

    const onGoogleCredential = async (credential: string) => {
      if (!birthDay || !birthMonth || !birthYear) {
        setError("Ingresa tu fecha de nacimiento antes de registrarte con Google.");
        return;
      }
      if (!acceptedTerms || !acceptedPrivacy || !termsDocument || !privacyDocument) {
        setError("Debes aceptar los Términos y Condiciones y la Política de Tratamiento de Datos Personales.");
        return;
      }
      setGoogleLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_URL}/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({
            idToken: credential,
            birthDate: `${birthYear.toString().padStart(4, "0")}-${birthMonth.toString().padStart(2, "0")}-${birthDay.toString().padStart(2, "0")}`,
            acceptedTerms,
            acceptedPrivacy,
            termsVersion: termsDocument.version,
            privacyVersion: privacyDocument.version,
          }),
        });

        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          setError(translateApiError(errorData.error) || "No se pudo completar el registro con Google.");
          return;
        }

        const payload = (await response.json()) as { requiresBilling?: boolean };

        if (payload.requiresBilling) {
          setBillingRequired(true);
          await refreshUser();
          navigate("/billing", { replace: true });
          return;
        }

        clearBillingState();
        await refreshUser();
        navigate("/dashboard", { replace: true });
      } catch {
        setError("No se pudo completar el registro con Google.");
      } finally {
        setGoogleLoading(false);
      }
    };

    let cancelled = false;

    const initializeGoogle = () => {
      if (cancelled || !window.google?.accounts?.id || !googleButtonRef.current) {
        return;
      }

      window.google.accounts.id.initialize({
        client_id: GOOGLE_CLIENT_ID,
        callback: (response) => {
          if (response?.credential) {
            void onGoogleCredential(response.credential);
          }
        },
      });

      googleButtonRef.current.innerHTML = "";
      window.google.accounts.id.renderButton(googleButtonRef.current, {
        theme: "outline",
        size: "large",
        text: "signup_with",
        shape: "rectangular",
        width: "320",
      });
      setGoogleReady(true);

      window.setTimeout(() => {
        if (!googleButtonRef.current || googleButtonRef.current.childElementCount > 0) {
          return;
        }
        setGoogleFailed(true);
        setError(`Google OAuth no se pudo inicializar en ${window.location.origin}. Verifica Authorized JavaScript origins para este client ID.`);
      }, 400);
    };

    if (window.google?.accounts?.id) {
      initializeGoogle();
      return () => { cancelled = true; };
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    script.onerror = () => {
      if (!cancelled) {
        setGoogleFailed(true);
        setError("No se pudo cargar el servicio de Google. Verifica tu conexión o intenta más tarde.");
      }
    };
    document.head.appendChild(script);

    return () => {
      cancelled = true;
      script.remove();
    };
  }, [navigate, birthDay, birthMonth, birthYear, acceptedTerms, acceptedPrivacy, termsDocument, privacyDocument]);

  useEffect(() => {
    if (googleReady || googleFailed || !GOOGLE_CLIENT_ID) return;
    const timer = window.setTimeout(() => {
      setGoogleFailed(true);
      setError("El servicio de Google está tardando demasiado. Usa correo y contraseña o recarga la página.");
    }, 10000);
    return () => window.clearTimeout(timer);
  }, [googleReady, googleFailed]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError("Correo y contraseña son obligatorios.");
      return;
    }

    if (!birthDay || !birthMonth || !birthYear) {
      setError("La fecha de nacimiento es obligatoria.");
      return;
    }

    const day = parseInt(birthDay, 10);
    const month = parseInt(birthMonth, 10);
    const year = parseInt(birthYear, 10);
    if (day < 1 || day > 31 || month < 1 || month > 12 || year < 1900 || year > new Date().getFullYear()) {
      setError("Fecha de nacimiento inválida.");
      return;
    }

    if (!acceptedTerms || !acceptedPrivacy) {
      setError("Debes aceptar los Términos y Condiciones y la Política de Tratamiento de Datos Personales.");
      return;
    }
    if (!termsDocument || !privacyDocument) {
      setError("No se pudieron validar las versiones vigentes de los documentos legales.");
      return;
    }

    const birthDate = `${year.toString().padStart(4, "0")}-${month.toString().padStart(2, "0")}-${day.toString().padStart(2, "0")}`;

    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
          birthDate,
          acceptedTerms,
          acceptedPrivacy,
          termsVersion: termsDocument?.version,
          privacyVersion: privacyDocument?.version,
        }),
      });

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        const serverError = (data as { error?: string }).error;
        if (response.status === 409) {
          setError("Ese correo ya está registrado.");
          return;
        }
        setError(serverError ? translateApiError(serverError) : "No se pudo crear la cuenta.");
        return;
      }

      const payload = (await response.json()) as { requiresBilling?: boolean };
      console.log("[Register] Success payload:", payload);
      clearBillingState();
      
      try {
        console.log("[Register] Refreshing user context...");
        await refreshUser();
        console.log("[Register] Refresh done. Navigating...");
      } catch (refreshErr) {
        console.error("[Register] refreshUser failed but register was OK:", refreshErr);
      }

      if (payload.requiresBilling) {
        setBillingRequired(true);
        navigate("/billing", { replace: true });
        return;
      }

      navigate("/dashboard", { replace: true });
    } catch {
      setError("No fue posible contactar el servidor de autenticación.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
          <Link to="/" className="flex items-center gap-2">
            <KokoLogo className="h-6 w-6" />
            <span className="text-xl font-serif font-semibold tracking-tight text-foreground">
              koko
            </span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-4 md:px-8">
        <div className="w-full max-w-md rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">Crear cuenta</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Regístrate por correo y contraseña o con Google.
            </p>
          </div>

          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Correo</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="username"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11"
                required
                maxLength={120}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <div className="relative">
                <Input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 pr-10"
                  required
                  minLength={12}
                  maxLength={128}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((value) => !value)}
                  className="absolute right-2 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                </button>
              </div>
              <p className="text-xs text-muted-foreground">{STRONG_PASSWORD_HINT}</p>
            </div>

            <div className="space-y-2">
              <Label>Fecha de nacimiento</Label>
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <Label htmlFor="birthDay" className="text-[10px] uppercase text-muted-foreground">Día</Label>
                  <Input id="birthDay" type="number" min={1} max={31} placeholder="DD" value={birthDay}
                    onChange={(e) => setBirthDay(e.target.value)} className="h-11" required />
                </div>
                <div>
                  <Label htmlFor="birthMonth" className="text-[10px] uppercase text-muted-foreground">Mes</Label>
                  <Input id="birthMonth" type="number" min={1} max={12} placeholder="MM" value={birthMonth}
                    onChange={(e) => setBirthMonth(e.target.value)} className="h-11" required />
                </div>
                <div>
                  <Label htmlFor="birthYear" className="text-[10px] uppercase text-muted-foreground">Año</Label>
                  <Input id="birthYear" type="number" min={1900} max={new Date().getFullYear()} placeholder="AAAA" value={birthYear}
                    onChange={(e) => setBirthYear(e.target.value)} className="h-11" required />
                </div>
              </div>
              <p className="text-[11px] text-muted-foreground">Koko es solo para mayores de 18 años.</p>
            </div>

            <div className="space-y-3 rounded-lg bg-background/60 border border-border/40 p-3">
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={acceptedTerms} onChange={(e) => setAcceptedTerms(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary" />
                <span className="text-xs text-foreground/80 leading-relaxed">
                  Acepto los{" "}
                  <Link to="/terms" target="_blank" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">
                    Términos y Condiciones
                  </Link>{" "}
                  (versión {termsDocument?.version || "cargando"}).
                </span>
              </label>
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" checked={acceptedPrivacy} onChange={(e) => setAcceptedPrivacy(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary" />
                <span className="text-xs text-foreground/80 leading-relaxed">
                  Autorizo el tratamiento de mis datos personales conforme a la{" "}
                  <Link to="/privacy" target="_blank" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">
                    Política de Tratamiento de Datos Personales
                  </Link>{" "}
                  (versión {privacyDocument?.version || "cargando"}).
                </span>
              </label>
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button type="submit" className="h-11 w-full" disabled={loading || googleLoading || legalDocumentsLoading}>
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Creando...
                </span>
              ) : "Crear cuenta"}
            </Button>
          </form>

          <div className="my-5 flex items-center gap-3 text-sm text-muted-foreground">
            <span className="h-px flex-1 bg-border/60" />
            <span>ó</span>
            <span className="h-px flex-1 bg-border/60" />
          </div>

          {GOOGLE_CLIENT_ID ? (
            <div className="space-y-2">
              <div className="flex justify-center">
                <div ref={googleButtonRef} className="min-h-11" />
              </div>
              {!googleFailed && (googleLoading || !googleReady) ? <Skeleton className="mx-auto h-3 w-44 rounded-full" /> : null}
              {googleFailed ? (
                <p className="text-center text-xs text-muted-foreground">
                  Google OAuth no disponible. Usa correo y contraseña para registrarte.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              OAuth con Google deshabilitado: define VITE_GOOGLE_CLIENT_ID para activarlo.
            </p>
          )}

          <div className="mt-6 text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta? <Link to="/login" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">Inicia sesión</Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Register;
