import { useEffect, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { setBillingRequired, setSelectedBillingPlan, getSelectedBillingPlan, clearBillingState } from "@/lib/billing";
import { Terminal } from "lucide-react";

const planPrices: Record<string, string> = {
  base: "39,000",
  guided: "89,000",
};

const Billing = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const incomingPlan = searchParams.get("plan") || "";
  const [selectedPlan, setSelectedPlan] = useState<string>(() => getSelectedBillingPlan());
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (incomingPlan === "base" || incomingPlan === "guided") {
      setSelectedPlan(incomingPlan);
      setSelectedBillingPlan(incomingPlan);
      return;
    }

    setSelectedBillingPlan(selectedPlan);
  }, [incomingPlan, selectedPlan]);

  useEffect(() => {
    setBillingRequired(true);
  }, []);

  const continueWithPlan = () => {
    setSubmitting(true);
    clearBillingState();
    setSubmitting(false);
    navigate("/dashboard", { replace: true });
  };

  return (
    <div className="min-h-screen bg-background text-foreground">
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

      <main className="container mx-auto flex min-h-[calc(100vh-4rem)] items-center justify-center px-4 py-12 md:px-8">
        <div className="w-full max-w-2xl rounded-xl border border-border/60 bg-card/40 p-6 shadow-xl shadow-primary/5">
          <h1 className="text-2xl font-bold text-foreground">Selecciona tu plan</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paso temporal para validar registro: luego conectaremos una pasarela de pago compatible en Colombia.
          </p>

          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {["base", "guided"].map((plan) => {
              const active = selectedPlan === plan;
              const title = plan === "base" ? "Plan Base" : "Plan Guiado";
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
                  <p className="mt-1 text-lg font-bold text-primary">${planPrices[plan]} COP/mes</p>
                </button>
              );
            })}
          </div>

          <div className="mt-6 flex flex-wrap gap-3">
            <Button onClick={continueWithPlan} disabled={submitting}>
              {submitting ? "Entrando..." : "Continuar"}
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

export default Billing;
