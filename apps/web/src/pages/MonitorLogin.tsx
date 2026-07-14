import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Eye, EyeOff, Loader2, Terminal } from "lucide-react";
import { clearBillingState } from "@/lib/billing";

type LoginPayload = {
  user?: {
    role?: string;
  };
};

const API_URL = "/api";

const MonitorLogin = () => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    const checkSession = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          return;
        }

        const me = (await response.json()) as { role?: string };
        const isMonitor = me.role === "instructor" || me.role === "admin";
        if (isMonitor) {
          navigate("/monitor/dashboard", { replace: true });
        }
      } catch {
        // Ignore silent auth check failures.
      }
    };

    void checkSession();
  }, [navigate]);

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");

    try {
      const response = await fetch(`${API_URL}/auth/monitor/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim(), password }),
      });

      if (!response.ok) {
        if (response.status === 403) {
          setError("Este acceso es solo para monitores.");
          return;
        }
        setError("Credenciales inválidas.");
        return;
      }

      const payload = (await response.json()) as LoginPayload;
      const role = payload.user?.role || "";
      const isMonitor = role === "instructor" || role === "admin";

      if (!isMonitor) {
        await fetch(`${API_URL}/auth/logout`, { method: "POST", credentials: "include" });
        setError("Este acceso es solo para monitores.");
        return;
      }

      clearBillingState();
      navigate("/monitor/dashboard", { replace: true });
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
            <Link to="/" className="group flex items-center gap-2">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="h-5 w-5"
                >
                  <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z"/>
                  <circle cx="9.5" cy="10.5" r="2.5" fill="currentColor"/>
                  <circle cx="14.5" cy="10.5" r="2.5" fill="currentColor"/>
                  <path d="M12 10.5h1"/>
                  <path d="M7 10.5l-2.5-2"/>
                  <path d="M17 10.5l2.5-2"/>
                </svg>
              </div>
              <span className="text-xl font-bold tracking-tight text-foreground">
                koko
              </span>
            </Link>
          <Link
            to="/login"
            className="text-xs font-semibold text-muted-foreground/80 transition-colors hover:text-foreground/90"
          >
            Estudiantes
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex h-[calc(100vh-4rem)] items-center justify-center px-4 py-4 md:px-8">
        <div className="w-full max-w-md rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">¡Bienvenido de vuelta!</h1>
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
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <Button type="submit" className="h-11 w-full" disabled={loading}>
              {loading ? (
                <span className="inline-flex items-center gap-2">
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Validando...
                </span>
              ) : "Entrar"}
            </Button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default MonitorLogin;
