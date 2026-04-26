import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { setBillingRequired, setSelectedBillingPlan, getSelectedBillingPlan, clearBillingState } from "@/lib/billing";
import { Terminal } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";

const planPrices: Record<string, { current: string; previous?: string }> = {
  base: { current: "39.000" },
  guided: { current: "89.000", previous: "99.000" },
  plus: { current: "149.000" },
};

interface UserProfile {
  role?: string;
}

const Billing = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { refreshUser } = useAuth();

  const incomingPlan = searchParams.get("plan") || "";
  const [selectedPlan, setSelectedPlan] = useState<string>(() => getSelectedBillingPlan());
  const [submitting, setSubmitting] = useState(false);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setBillingRequired(true);
  }, []);

  useEffect(() => {
    const checkUserRole = async () => {
      try {
        const API_URL = "/api";

        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (response.ok) {
          const user = (await response.json()) as UserProfile;
          
          // Si es admin o instructor, redirigir al dashboard correspondiente
          if (user.role === "admin") {
            clearBillingState();
            navigate("/admin/dashboard", { replace: true });
            return;
          }
          if (user.role === "instructor") {
            clearBillingState();
            navigate("/monitor/dashboard", { replace: true });
            return;
          }
        }
      } catch {
        // Ignorar errores silenciosamente
      } finally {
        setLoading(false);
      }
    };

    void checkUserRole();
  }, [navigate]);

  useEffect(() => {
    if (incomingPlan === "base" || incomingPlan === "guided") {
      setSelectedPlan(incomingPlan);
      setSelectedBillingPlan(incomingPlan);
      return;
    }

    setSelectedBillingPlan(selectedPlan);
  }, [incomingPlan, selectedPlan]);

  const continueWithPlan = async () => {
    setSubmitting(true);
    try {
      const response = await fetch("/api/auth/membership", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify({ plan: selectedPlan }),
      });

      if (!response.ok) {
        throw new Error("No fue posible actualizar el plan.");
      }

      await refreshUser();
      clearBillingState();
      navigate("/dashboard", { replace: true });
    } catch (error) {
      console.error("Error updating plan:", error);
      alert("Hubo un error al procesar tu plan. Por favor intenta de nuevo.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return <BillingSkeleton />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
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
                <path d="M9 10h.01" />
                <path d="M15 10h.01" />
                <path d="M12 2a8 8 0 0 0-8 8v12l3-3 2.5 2.5L12 19l2.5 2.5L17 19l3 3V10a8 8 0 0 0-8-8z" />
              </svg>
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">
              koko
            </span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 md:px-8">
        <div className="w-full max-w-2xl rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <h1 className="text-2xl font-bold text-foreground">Selecciona tu plan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paso temporal para validar registro: luego conectaremos una pasarela de pago compatible en Colombia.
          </p>

          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {["base", "guided", "plus"].map((plan) => {
              const active = selectedPlan === plan;
              let title = "";
              if (plan === "base") title = "Plan Base";
              else if (plan === "guided") title = "Plan Guiado";
              else if (plan === "plus") title = "Plan Plus";
              const pricing = planPrices[plan];
              return (
                <button
                  key={plan}
                  type="button"
                  onClick={() => {
                    setSelectedPlan(plan);
                    setSelectedBillingPlan(plan);
                  }}
                  className={`rounded-lg border p-4 text-left transition ${
                    active ? "border-primary/50 bg-primary/10" : "border-border/50 bg-background/50"
                  }`}
                >
                  <p className="text-sm font-semibold text-foreground">{title}</p>
                  <p className="mt-1 flex flex-wrap items-baseline gap-x-2 gap-y-0.5 text-lg font-bold text-primary">
                    <span>${pricing.current}</span>
                    {pricing.previous ? (
                      <span className="text-xs font-semibold text-muted-foreground/60 line-through decoration-muted-foreground/40">${pricing.previous}</span>
                    ) : null}
                    <span className="text-[10px] font-medium uppercase tracking-wider text-muted-foreground/80">COP/mes</span>
                  </p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={continueWithPlan} disabled={submitting}>
              {submitting ? "Entrando..." : `Suscríbete a ${selectedPlan === "base" ? "Plan Base" : selectedPlan === "guided" ? "Plan Guiado" : "Plan Plus"}`}
            </Button>
            <Button
              variant="outline"
              onClick={() => {
                clearBillingState();
                navigate("/register", { replace: true });
              }}
            >
              Cancelar
            </Button>
          </div>
        </div>
      </main>
    </div>
  );
};

const BillingSkeleton = () => {
  return (
    <div className="min-h-screen bg-background text-foreground">
      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
          <div className="flex items-center gap-2">
            <Skeleton className="h-8 w-8 rounded-lg" />
            <Skeleton className="h-5 w-20 rounded-md" />
          </div>
        </div>
      </header>

      <main className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 md:px-8">
        <div className="w-full max-w-2xl rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <Skeleton className="h-8 w-56 rounded-md" />
          <Skeleton className="mt-2 h-4 w-80 max-w-full rounded-md" />
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {Array.from({ length: 2 }).map((_, index) => (
              <div key={index} className="rounded-lg border border-border/50 bg-background/50 p-4">
                <Skeleton className="h-4 w-24 rounded-md" />
                <Skeleton className="mt-2 h-5 w-32 rounded-md" />
                <Skeleton className="mt-4 h-4 w-full rounded-md" />
                <Skeleton className="mt-2 h-4 w-5/6 rounded-md" />
              </div>
            ))}
          </div>
          <div className="mt-6 flex gap-3">
            <Skeleton className="h-11 flex-1 rounded-md" />
            <Skeleton className="h-11 flex-1 rounded-md" />
          </div>
          <Skeleton className="mt-6 h-11 w-full rounded-md" />
        </div>
      </main>
    </div>
  );
};

export default Billing;
