import { useEffect, useRef, useState } from "react";
import KokoLogo from "@/components/ui/KokoLogo";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { clearBillingState, setBillingRequired } from "@/lib/billing";
import { getCSRFToken } from "@/lib/csrf";
import { translateApiError } from "@/lib/utils";
import { useAuth } from "@/contexts/AuthContext";
import { toast } from "sonner";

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

const resolveDashboardPath = (role?: string) => {
  if (role === "admin") {
    return "/admin/dashboard";
  }
  if (role === "instructor") {
    return "/monitor/dashboard";
  }
  return "/dashboard";
};

type AuthResponsePayload = {
  requiresBilling?: boolean;
  user?: {
    role?: string;
  };
};

const Login = () => {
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
  const [rateLimitSeconds, setRateLimitSeconds] = useState(0);
  const rateLimitToastId = useRef<string | number | null>(null);

  useEffect(() => {
    if (rateLimitSeconds <= 0) return;
    const interval = window.setInterval(() => {
      setRateLimitSeconds((prev) => {
        const next = prev - 1;
        if (next <= 0) {
          window.clearInterval(interval);
          if (rateLimitToastId.current !== null) {
            toast.dismiss(rateLimitToastId.current);
            rateLimitToastId.current = null;
          }
          return 0;
        }
        if (rateLimitToastId.current !== null) {
          toast.error(`Demasiados intentos. Espera ${next}s para volver a intentar.`, {
            id: rateLimitToastId.current,
            duration: Infinity,
          });
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [rateLimitSeconds]);

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          // Keep login page available even when there is an active cookie session.
        }
      } catch {
        // Ignore silent auth check failures.
      }
    };

    void checkSession();
  }, []);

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
          const errorData = await response.json().catch(() => ({}));
          setError(errorData.error || "No se pudo iniciar sesión con Google.");
          return;
        }

        const payload = (await response.json()) as AuthResponsePayload;

        if (payload.requiresBilling) {
          setBillingRequired(true);
          await refreshUser();
          navigate("/billing", { replace: true });
          return;
        }

        clearBillingState();
        await refreshUser();
        navigate(resolveDashboardPath(payload.user?.role), { replace: true });
      } catch {
        setError("No se pudo iniciar sesión con Google.");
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
        text: "continue_with",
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
  }, [navigate]);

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
    setLoading(true);
    setError("");

    try {
      const csrfToken = getCSRFToken();
      const response = await fetch(`${API_URL}/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json", ...(csrfToken ? { "X-CSRF-Token": csrfToken } : {}) },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!response.ok) {
        if (response.status === 429) {
          const retryAfter = parseInt(response.headers.get("Retry-After") ?? "60", 10);
          const seconds = isNaN(retryAfter) || retryAfter <= 0 ? 60 : retryAfter;
          setRateLimitSeconds(seconds);
          const id = toast.error(`Demasiados intentos. Espera ${seconds}s para volver a intentar.`, {
            duration: Infinity,
          });
          rateLimitToastId.current = id;
        } else {
          const body = await response.json().catch(() => ({})) as { error?: string };
          toast.error(translateApiError(body.error) || "Credenciales invalidas o sesion no autorizada.");
        }
        return;
      }

      const payload = (await response.json()) as AuthResponsePayload;
      console.log("[Login] Success payload:", payload);
      clearBillingState();
      
      try {
        await refreshUser();
      } catch (refreshErr) {
        console.error("[Login] refreshUser failed but login was OK:", refreshErr);
        toast.error("No se pudo cargar tu perfil. Intenta de nuevo.");
        return;
      }

      navigate(resolveDashboardPath(payload.user?.role), { replace: true });
    } catch {
      toast.error("No fue posible contactar el servidor de autenticación.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="h-screen overflow-hidden bg-background text-foreground">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center px-4 md:px-8">
          <Link to="/" className="flex items-center gap-2">
            <KokoLogo className="h-6 w-6" />
            <span className="text-xl font-serif font-semibold tracking-tight text-foreground">
              koko
            </span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex h-[calc(100vh-4rem)] items-center justify-center px-4 py-4 md:px-8">
        <div className="w-full max-w-md rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">Iniciar sesión</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Accede a tu progreso, rutas activas y evaluaciones técnicas.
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
                  autoComplete="current-password"
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  className="h-11 pr-10"
                  required
                  minLength={8}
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
              <div className="pt-1 text-right">
                <Link to="/forgot-password" className="text-xs text-muted-foreground hover:text-foreground">
                  ¿Has olvidado tu contraseña?
                </Link>
              </div>
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button type="submit" className="h-11 w-full" disabled={loading || googleLoading || rateLimitSeconds > 0}>
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validando...
                </span>
              ) : "Entrar"}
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
                  Google OAuth no disponible. Usa correo y contraseña para ingresar.
                </p>
              ) : null}
            </div>
          ) : (
            <p className="text-center text-xs text-muted-foreground">
              OAuth con Google deshabilitado: define VITE_GOOGLE_CLIENT_ID para activarlo.
            </p>
          )}

          <div className="mt-5 text-center text-sm text-muted-foreground">
            ¿No tienes cuenta? <Link to="/register" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">Regístrate</Link>
          </div>

        </div>
      </main>
    </div>
  );
};

export default Login;
