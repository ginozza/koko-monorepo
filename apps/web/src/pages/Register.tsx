import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Terminal } from "lucide-react";
import { clearBillingState, setBillingRequired } from "@/lib/billing";
import { STRONG_PASSWORD_HINT, validateStrongPassword } from "@/lib/password";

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

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8080";
const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || "";

const Register = () => {
  const navigate = useNavigate();
  const googleButtonRef = useRef<HTMLDivElement | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
  const [googleReady, setGoogleReady] = useState(false);
  const [error, setError] = useState("");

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
    if (!GOOGLE_CLIENT_ID) {
      return;
    }

    const onGoogleCredential = async (credential: string) => {
      setGoogleLoading(true);
      setError("");

      try {
        const response = await fetch(`${API_URL}/auth/google`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          credentials: "include",
          body: JSON.stringify({ idToken: credential }),
        });

        if (!response.ok) {
          setError("No se pudo completar el registro con Google.");
          return;
        }

        const payload = (await response.json()) as { requiresBilling?: boolean };

        if (payload.requiresBilling) {
          setBillingRequired(true);
          navigate("/billing", { replace: true });
          return;
        }

        clearBillingState();
        navigate("/dashboard", { replace: true });
      } catch {
        setError("No se pudo completar el registro con Google.");
      } finally {
        setGoogleLoading(false);
      }
    };

    const initializeGoogle = () => {
      if (!window.google?.accounts?.id || !googleButtonRef.current) {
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
        setError(`Google OAuth no se pudo inicializar en ${window.location.origin}. Verifica Authorized JavaScript origins para este client ID.`);
      }, 400);
    };

    if (window.google?.accounts?.id) {
      initializeGoogle();
      return;
    }

    const script = document.createElement("script");
    script.src = "https://accounts.google.com/gsi/client";
    script.async = true;
    script.defer = true;
    script.onload = initializeGoogle;
    document.head.appendChild(script);

    return () => {
      script.remove();
    };
  }, [navigate]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!email.trim() || !password.trim()) {
      setError("Correo y contraseña son obligatorios.");
      return;
    }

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
        }),
      });

      if (!response.ok) {
        if (response.status === 409) {
          setError("Ese correo ya está registrado.");
          return;
        }
        setError("No se pudo crear la cuenta.");
        return;
      }

      const payload = (await response.json()) as { requiresBilling?: boolean };

      if (payload.requiresBilling) {
        setBillingRequired(true);
        navigate("/billing", { replace: true });
        return;
      }

      clearBillingState();
      navigate("/dashboard", { replace: true });
    } catch {
      setError("No fue posible contactar el servidor de autenticación.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-background text-foreground">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
          <Link to="/" className="flex items-center gap-2">
            <Terminal className="h-6 w-6 text-primary" />
            <span className="text-lg font-bold tracking-tight text-foreground">
              BAJO<span className="text-primary">NIVEL</span>
            </span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex h-[calc(100vh-4rem)] items-center justify-center px-4 py-4 md:px-8">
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

              <div className="pt-1 text-right">
                <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">
                  ¿Has olvidado tu contraseña?
                </Link>
              </div>
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button type="submit" className="h-11 w-full" disabled={loading || googleLoading}>
              {loading ? "Creando..." : "Crear cuenta"}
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
              {googleLoading ? (
                <p className="text-center text-xs text-muted-foreground">Conectando con Google...</p>
              ) : null}
              {!googleReady ? (
                <p className="text-center text-xs text-muted-foreground">Cargando Google OAuth...</p>
              ) : null}
            </div>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              OAuth con Google deshabilitado: define VITE_GOOGLE_CLIENT_ID para activarlo.
            </p>
          )}

          <div className="mt-6 text-center text-sm text-muted-foreground">
            ¿Ya tienes cuenta? <Link to="/login" className="text-primary underline underline-offset-2">Inicia sesión</Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default Register;
