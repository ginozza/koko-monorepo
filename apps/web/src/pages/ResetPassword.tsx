import { useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { STRONG_PASSWORD_HINT, validateStrongPassword } from "@/lib/password";
import { translateApiError } from "@/lib/utils";

const API_URL = "/api";

const ResetPassword = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const token = useMemo(() => searchParams.get("token") || "", [searchParams]);
  const email = useMemo(() => searchParams.get("email") || "", [searchParams]);
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (!token || !email) {
      setError("El enlace de recuperación es inválido o está incompleto.");
      return;
    }

    const passwordError = validateStrongPassword(password);
    if (passwordError) {
      setError(passwordError);
      return;
    }

    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email, token, newPassword: password }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        setError(translateApiError(body.error) || "El enlace de recuperacion expiro o es invalido.");
        return;
      }

      navigate("/login", { replace: true });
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
            <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" className="h-6 w-6 text-terracotta">
              <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z"/>
              <circle cx="9.5" cy="10.5" r="2.5" fill="currentColor"/>
              <circle cx="14.5" cy="10.5" r="2.5" fill="currentColor"/>
              <path d="M12 10.5h1"/>
              <path d="M7 10.5l-2.5-2"/>
              <path d="M17 10.5l2.5-2"/>
            </svg>
            <span className="text-xl font-serif font-semibold tracking-tight text-foreground">
              koko
            </span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex h-[calc(100vh-4rem)] items-center justify-center px-4 py-4 md:px-8">
        <div className="w-full max-w-md rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <div className="mb-6">
            <h1 className="text-2xl font-bold text-foreground">Nueva contraseña</h1>
            <p className="mt-1 text-sm text-muted-foreground">{STRONG_PASSWORD_HINT}</p>
          </div>

          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-2">
              <Label htmlFor="password">Contraseña</Label>
              <Input
                id="password"
                name="password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                className="h-11"
                required
                minLength={12}
                maxLength={128}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
              <Input
                id="confirmPassword"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                className="h-11"
                required
                minLength={12}
                maxLength={128}
              />
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}

            <SubmitButton loading={loading} loadingText="Actualizando..." className="w-full">
              Actualizar contraseña
            </SubmitButton>
          </form>

          <div className="mt-6 text-center text-sm text-muted-foreground">
            Volver a <Link to="/login" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">Iniciar sesión</Link>
          </div>
        </div>
      </main>
    </div>
  );
};

export default ResetPassword;
