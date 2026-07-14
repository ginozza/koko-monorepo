import { useState } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { translateApiError } from "@/lib/utils";

const API_URL = "/api";

const ForgotPassword = () => {
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const onSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError("");
    setMessage("");

    try {
      const response = await fetch(`${API_URL}/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ email: email.trim().toLowerCase() }),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({})) as { error?: string };
        setError(translateApiError(body.error) || "No se pudo procesar la solicitud.");
        return;
      }

      const payload = (await response.json()) as { message?: string };
      setMessage(payload.message || "Si el correo existe, te enviaremos instrucciones para restablecer la contraseña.");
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
            <h1 className="text-2xl font-bold text-foreground">Recuperar contraseña</h1>
            <p className="mt-1 text-sm text-muted-foreground">
              Ingresa tu correo y te enviaremos el proceso de recuperación.
            </p>
          </div>

          <form className="space-y-4" onSubmit={onSubmit} noValidate>
            <div className="space-y-2">
              <Label htmlFor="email">Correo</Label>
              <Input
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                className="h-11"
                required
                maxLength={120}
              />
            </div>

            {error ? <p className="text-sm text-destructive">{error}</p> : null}
            {message ? <p className="text-sm text-emerald-500">{message}</p> : null}

            <SubmitButton loading={loading} loadingText="Enviando..." className="w-full">
              Enviar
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

export default ForgotPassword;
