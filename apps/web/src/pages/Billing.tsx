import { useEffect, useMemo, useState } from "react";
import AutoRenewal from "@/components/billing/AutoRenewal";
import KokoLogo from "@/components/ui/KokoLogo";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { setBillingRequired, setSelectedBillingPlan, getSelectedBillingPlan, clearBillingState, createCheckout, syncPayment, clearCheckoutKey } from "@/lib/billing";
import { Check, Clock, Zap, Loader2 } from "lucide-react";
import { useAuth } from "@/contexts/AuthContext";
import { ErrorModal } from "@/components/ui/error-modal";
import { csrfHeaders } from "@/lib/csrf";

type PlanKey = "free_trial" | "base" | "pro" | "plus";

type PlanInfo = {
  key: PlanKey;
  name: string;
  price: number;
  previousPrice?: number;
  description: string;
  features: string[];
  highlight: boolean;
  comingSoon?: boolean;
};

const plans: PlanInfo[] = [
  {
    key: "free_trial",
    name: "Prueba Gratis",
    price: 0,
    description: "Explora la plataforma sin compromiso.",
    features: [
      "Primera clase completa de Fundamentos de C",
      "Lecturas, quizzes y práctica de código real",
      "Acceso a la comunidad",
      "Perfil adaptativo de habilidades",
      "Demás clases, cursos y Koko Lab no incluidos",
    ],
    highlight: false,
  },
  {
    key: "base",
    name: "Base",
    price: 14900,
    description: "Aprendizaje autodidacta con todas las rutas.",
    features: [
      "Acceso a todos los cursos y rutas",
      "Teoría y materiales de clase",
      "Ejercicios interactivos y quizzes",
      "Foro y comunidad",
      "Laboratorios con cuota",
      "Gamificación y progreso",
    ],
    highlight: false,
  },
  {
    key: "pro",
    name: "Pro",
    price: 59000,
    description: "Aprendizaje guiado con mentorías grupales.",
    features: [
      "Todo lo de Base",
      "Monitorías grupales incluidas",
      "Hasta 10 parciales de Koko Lab por día",
      "Videos y materiales exclusivos",
      "Revisión automática de ejercicios",
      "Feedback y preparación para parciales",
      "Clases grabadas disponibles 24/7",
    ],
    highlight: true,
  },
  {
    key: "plus",
    name: "Plus",
    price: 89000,
    description: "La experiencia más completa, con atención prioritaria.",
    features: [
      "Todo lo de Pro",
      "Koko Lab sin límite",
      "Asesorías en grupos reducidos (máx. 5 personas)",
      "Revisión de código prioritaria por monitores",
      "Acompañamiento en proyectos de curso",
      "Rutas de aprendizaje personalizadas por perfil",
      "Preparación intensiva para exámenes",
      "Sesiones de mentoría garantizadas (mín. 2/mes)",
    ],
    highlight: false,
    comingSoon: true,
  },
];

declare global {
  interface Window {
    WidgetCheckout: new (config: WompiWidgetConfig) => WompiWidgetInstance;
  }
}

interface WompiWidgetConfig {
  currency: string;
  amountInCents: number;
  reference: string;
  publicKey: string;
  signature: { integrity: string };
  redirectUrl?: string;
  taxInCents?: { vat: number; consumption: number };
  customerData?: { email: string; fullName: string };
}

interface WompiWidgetInstance {
  open: (callback: (result: WompiResult) => void) => void;
}

interface WompiResult {
  transaction: {
    id: string;
    status: string;
    reference: string;
  };
  error?: {
    type: string;
    messages: string[];
  };
}

const formatPrice = (price: number) => price.toLocaleString("es-CO");

let wompiScriptPromise: Promise<void> | null = null;

const loadWompiScript = (): Promise<void> => {
  if (wompiScriptPromise) return wompiScriptPromise;
  if (document.querySelector('script[src="https://checkout.wompi.co/widget.js"]')) {
    wompiScriptPromise = Promise.resolve();
    return wompiScriptPromise;
  }
  wompiScriptPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://checkout.wompi.co/widget.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => {
      wompiScriptPromise = null;
      reject(new Error("No se pudo cargar el widget de pago."));
    };
    document.head.appendChild(script);
  });
  return wompiScriptPromise;
};

const Billing = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user, loading, refreshUser } = useAuth();

  const incomingPlan = searchParams.get("plan") || "";
  const [selectedPlan, setSelectedPlan] = useState<PlanKey>(() => {
    const stored = getSelectedBillingPlan();
    if (stored === "free_trial" || stored === "base" || stored === "pro") {
      return stored;
    }
    return "pro";
  });
  const [mode, setMode] = useState(() => ["monthly", "semester", "duo"].includes(searchParams.get("mode") || "") ? searchParams.get("mode")! : "monthly");
  const isAnnual = mode === "semester";
  const priceFactor = mode === "semester" ? 5.4 : mode === "duo" ? 1.6 : 1;
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [acceptedCheckout, setAcceptedCheckout] = useState(false);

  useEffect(() => {
    setBillingRequired(true);
  }, []);

  useEffect(() => {
    if (!loading && !user) {
      clearBillingState();
      navigate("/login", { replace: true });
      return;
    }
    if (user?.role === "admin") {
      clearBillingState();
      navigate("/admin/dashboard", { replace: true });
    } else if (user?.role === "instructor") {
      clearBillingState();
      navigate("/monitor/dashboard", { replace: true });
    }
  }, [user, loading, navigate]);

  useEffect(() => {
    const validPlans: PlanKey[] = ["free_trial", "base", "pro"];
    if (validPlans.includes(incomingPlan as PlanKey)) {
      setSelectedPlan(incomingPlan as PlanKey);
      setSelectedBillingPlan(incomingPlan);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [incomingPlan]);

  const selected = useMemo(() => plans.find((p) => p.key === selectedPlan) || plans[2], [selectedPlan]);
  const sidebarPrice = Math.round(selected.price * priceFactor);
  const sidebarPrevPrice = selected.previousPrice !== undefined && isAnnual
    ? Math.round(selected.previousPrice * 0.85)
    : selected.previousPrice;

  const confirmPayment = async (reference:string,id:string) => {
    const payment = await syncPayment(reference,id);
    if(payment.status !== 'PENDING') clearCheckoutKey(selectedPlan+':'+mode);
    if(payment.status === 'APPROVED' && payment.fulfillmentStatus === 'applied') {
      await refreshUser(); clearBillingState();
      navigate(payment.paymentType === 'mentoring' ? '/live-mentoring' : '/profile', {replace:true}); return;
    }
    setError(payment.status === 'PENDING' ? 'Tu pago sigue pendiente. Espera la confirmación de Wompi; no hagas otra compra.' : payment.status === 'APPROVED' ? 'El pago fue recibido y requiere revisión. Contacta a soporte con la referencia '+reference+'. No repitas la compra.' : 'El pago no fue aprobado. Revisa el medio de pago antes de intentarlo de nuevo.');
  };
  useEffect(() => {
    const reference=searchParams.get('reference'), id=searchParams.get('id');
    if(!user || !reference || !id)return;
    void confirmPayment(reference,id).catch(err=>setError(err.message));
  // The return parameters identify one canonical transaction.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  },[searchParams,user?.id]);

  const openWompiWidget = async () => {
    if (!acceptedCheckout) {
      setError("Debes aceptar los términos del servicio para continuar con el pago.");
      return;
    }

    setSubmitting(true);
    setError("");

    try {
      
      const checkout = await createCheckout(selectedPlan, mode);

      if (!checkout.publicKey) {
        throw new Error("WOMPI_PUBLIC_KEY no está configurada en el servidor.");
      }

      await loadWompiScript();

      // Scroll to top so the Widget modal is visible centered in the viewport
      window.scrollTo(0, 0);

      const widget = new window.WidgetCheckout({
        currency: "COP",
        amountInCents: checkout.amountInCents,
        reference: checkout.reference,
        publicKey: checkout.publicKey,
        signature: { integrity: checkout.signature },
        redirectUrl: window.location.origin + "/billing?reference=" + encodeURIComponent(checkout.reference),
        taxInCents: { vat: 0, consumption: 0 },
        customerData: {
          email: user?.email || "",
          fullName: user?.name || "",
        },
      });

      widget.open(async (result) => {
        try { if (result.transaction?.id) await confirmPayment(checkout.reference,result.transaction.id);
        else if(result.error) setError(result.error.messages?.join(", ") || "No se pudo procesar el pago.");
        } catch(err){setError(err instanceof Error ? err.message : "No se pudo verificar el pago. No repitas la compra.");}
        finally {setSubmitting(false);}
      });
    } catch (err) {
      setSubmitting(false);
      setError(err instanceof Error ? err.message : "Hubo un error al iniciar el pago.");
    }
  };

  const continueWithPlan = async () => {
    if (selected.key === "free_trial") {
      setSubmitting(true);
      setError("");
      try {
        const response = await fetch("/api/auth/membership", {
          method: "PATCH",
          headers: { "Content-Type": "application/json", ...csrfHeaders() },
          credentials: "include",
          body: JSON.stringify({ plan: selectedPlan }),
        });

        if (response.status === 401) {
          clearBillingState();
          navigate("/login", { replace: true });
          return;
        }

        if (!response.ok) {
          const data = await response.json().catch(() => ({}));
          throw new Error(data.error || "No fue posible actualizar el plan.");
        }

        await refreshUser();
        clearBillingState();
        navigate("/dashboard", { replace: true });
      } catch (err) {
        setError(err instanceof Error ? err.message : "Hubo un error al procesar tu plan. Por favor intenta de nuevo.");
      } finally {
        setSubmitting(false);
      }
    } else {
      await openWompiWidget();
    }
  };

  if (loading) {
    return <BillingSkeleton />;
  }

  return (
    <div className="min-h-screen bg-background text-foreground">
      <ErrorModal
        open={!!error}
        onClose={() => setError("")}
        message={error}
      />

      <header className="border-b border-border/50 bg-background/80 backdrop-blur-md">
        <div className="container mx-auto flex h-16 items-center justify-between px-4 md:px-8">
          <Link to="/" className="group flex items-center gap-2">
            <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary/10 text-primary transition-colors group-hover:bg-primary group-hover:text-primary-foreground">
              <KokoLogo className="h-5 w-5" />
            </div>
            <span className="text-xl font-bold tracking-tight text-foreground">koko</span>
          </Link>
        </div>
      </header>

      <main className="container mx-auto flex min-h-[calc(100vh-4rem)] items-start justify-center px-4 py-12 md:px-8">
        <div className="w-full max-w-5xl">
          <div className="mb-8 text-center">
            <h1 className="text-3xl font-bold text-foreground">Elige tu plan</h1>
            <p className="mt-2 text-sm text-muted-foreground">
              Todos los planes incluyen acceso a la comunidad, gamificación y perfil de habilidades.
            </p>
          </div>

          <div className="flex items-center justify-center gap-3 mb-8">
            <div className="inline-flex items-center rounded-xl border border-border/50 bg-card p-1">
              <button
                onClick={() => setMode("monthly")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  mode === "monthly"
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Mensual
              </button>
              <button
                onClick={() => setMode("semester")}
                className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                  isAnnual
                    ? "bg-primary text-primary-foreground shadow-sm"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                Semestral
              </button>
              <button onClick={() => setMode('duo')} className={"px-4 py-2 rounded-lg text-sm " + (mode==='duo'?'bg-primary text-primary-foreground':'')}>Dúo</button>
            </div>
            {isAnnual && (
              <span className="bg-success/10 text-success text-xs rounded-full px-2 py-0.5 font-medium">
                Ahorra 10%
              </span>
            )}
          </div>

          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            {/* Plan selection grid */}
            <div className="grid gap-4 sm:grid-cols-2">
              {plans.map((plan) => {
                const active = selectedPlan === plan.key;
                const effectivePrice = Math.round(plan.price * priceFactor);
                const effectivePrevPrice = plan.previousPrice !== undefined && isAnnual
                  ? Math.round(plan.previousPrice * 0.85)
                  : plan.previousPrice;
                return (
                  <button
                    key={plan.key}
                    type="button"
                    onClick={() => {
                      if (plan.comingSoon) return;
                      setSelectedPlan(plan.key);
                      setSelectedBillingPlan(plan.key);
                    }}
                    disabled={plan.comingSoon}
                    className={`relative rounded-xl border p-5 text-left transition-all ${
                      plan.comingSoon
                        ? "opacity-50 cursor-not-allowed border-border/30 bg-card/20"
                        : active
                          ? "border-primary/50 bg-primary/5 ring-1 ring-primary/20 shadow-md"
                          : "border-border/50 bg-card/40 hover:border-primary/20 hover:bg-card/60"
                    } ${plan.highlight ? "md:col-span-1" : ""}`}
                  >
                    {plan.highlight && (
                      <div className="absolute -top-3 right-4 rounded-full bg-primary px-3 py-0.5 text-[10px] font-semibold text-primary-foreground uppercase tracking-wider">
                        Recomendado
                      </div>
                    )}
                    {plan.comingSoon && (
                      <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-muted-foreground/70 px-3 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                        Próximamente
                      </div>
                    )}
                    <h3 className="mb-1 text-base font-bold text-foreground">{plan.name}</h3>
                    <p className="mb-3 text-xs text-muted-foreground">{plan.description}</p>
                    <p className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <span className="text-2xl font-extrabold text-foreground">
                        {plan.price === 0
                          ? "Gratis"
                          : `$${formatPrice(effectivePrice)}`}
                      </span>
                      {effectivePrevPrice !== undefined && (
                        <span className="text-sm font-medium text-muted-foreground/50 line-through">
                          ${formatPrice(effectivePrevPrice)}
                        </span>
                      )}
                      {plan.price !== 0 && (
                        <span className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground/70">
                          COP {mode === "semester" ? "/ 6 meses" : mode === "duo" ? "/ mes · 2 personas" : "/ mes"}
                        </span>
                      )}
                      {isAnnual && plan.price !== 0 && (
                        <span className="bg-success/10 text-success text-xs rounded-full px-2 py-0.5 font-medium">
                          Ahorra 10%
                        </span>
                      )}
                    </p>
                  </button>
                );
              })}
            </div>

            {/* Sidebar with grid-paper background */}
            <div
              className="relative rounded-xl border border-border/60 bg-card/40 overflow-hidden"
              style={{
                backgroundImage: `
                  linear-gradient(rgba(128,128,128,0.06) 1px, transparent 1px),
                  linear-gradient(90deg, rgba(128,128,128,0.06) 1px, transparent 1px)
                `,
                backgroundSize: "20px 20px",
              }}
            >
              <div className="absolute inset-0 bg-gradient-to-b from-background/40 to-background/80 pointer-events-none" />

              <div className="relative p-6">
                <div className="mb-4">
                  <h2 className="text-lg font-bold text-foreground">{selected.name}</h2>
                  <p className="text-xs text-muted-foreground">{selected.description}</p>
                </div>

                {/* Price */}
                <div className="mb-6 rounded-lg bg-background/60 border border-border/30 p-4">
                  <div className="flex items-baseline gap-2">
                    <span className="text-3xl font-extrabold text-foreground">
                      {selected.price === 0
                        ? "Gratis"
                        : `$${formatPrice(sidebarPrice)}`}
                    </span>
                    {selected.price !== 0 && (
                      <span className="text-sm text-muted-foreground">COP {mode === "semester" ? "/ 6 meses" : mode === "duo" ? "/ mes · 2 personas" : "/ mes"}</span>
                    )}
                  </div>
                  {sidebarPrevPrice !== undefined && (
                    <p className="mt-1 text-xs text-muted-foreground/60">
                      Antes <span className="line-through">${formatPrice(sidebarPrevPrice)} COP {mode === "semester" ? "/ 6 meses" : mode === "duo" ? "/ mes · 2 personas" : "/ mes"}</span>
                    </p>
                  )}
                  {isAnnual && selected.price !== 0 && (
                    <p className="mt-2 text-xs text-success font-medium">
                      Pago por seis meses · Ahorra 10%
                    </p>
                  )}
                  {selected.key === "free_trial" && (
                    <p className="mt-2 text-xs text-muted-foreground/70 leading-relaxed">
                      Al finalizar la prueba gratuita, necesitarás una suscripción activa para continuar.
                    </p>
                  )}
                </div>

                {/* Features list */}
                <div className="mb-6">
                  <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                    Incluye
                  </h3>
                  <ul className="space-y-2.5">
                    {selected.features.map((feature) => (
                      <li key={feature} className="flex items-start gap-2.5 text-sm text-foreground/80">
                        <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                        <span>{feature}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Duration info */}
                {selected.key !== "free_trial" && (
                  <div className="mb-6 flex items-center gap-2 rounded-lg bg-background/60 border border-border/30 p-3 text-xs text-muted-foreground">
                    <Clock className="h-4 w-4 text-primary/70 flex-shrink-0" />
                    <span>Suscripción mensual. Renovación automática cada 30 días. Cancela cuando quieras.</span>
                  </div>
                )}

                {selected.key === "free_trial" && (
                  <div className="mb-6 flex items-center gap-2 rounded-lg bg-primary/5 border border-primary/20 p-3 text-xs text-muted-foreground">
                    <Zap className="h-4 w-4 text-primary flex-shrink-0" />
                    <span>Acceso inmediato a la primera clase completa de Fundamentos de C. No incluye parciales de Koko Lab ni cursos adicionales.</span>
                  </div>
                )}

                {/* Checkout consent */}
                {selected.key !== "free_trial" && (
                  <div className="mb-4 rounded-lg bg-background/60 border border-border/40 p-3">
                    <label className="flex items-start gap-2 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={acceptedCheckout}
                        onChange={(e) => setAcceptedCheckout(e.target.checked)}
                        className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                      />
                      <span className="text-[11px] text-muted-foreground leading-relaxed">
                        Autorizo el inicio inmediato del servicio digital contratado, acepto la{" "}
                        <strong>renovación automática</strong> de mi suscripción y reconozco que he
                        leído los{" "}
                        <Link to="/terms" target="_blank" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">
                          Términos y Condiciones
                        </Link>{" "}
                        y la{" "}
                        <Link to="/privacy" target="_blank" className="text-terracotta underline underline-offset-2 hover:text-terracotta-hover">
                          Política de Tratamiento de Datos
                        </Link>{" "}
                        de Koko, incluyendo la sección de derecho de retracto y reembolsos.
                      </span>
                    </label>
                  </div>
                )}

                {/* CTA */}
                <Button
                  onClick={continueWithPlan}
                  disabled={submitting || selected.comingSoon}
                  className="w-full"
                  size="lg"
                >
                  {selected.comingSoon ? (
                    "Próximamente"
                  ) : submitting ? (
                    <span className="flex items-center gap-2">
                      <Loader2 className="h-4 w-4 animate-spin" />
                      {selected.key === "free_trial" ? "Procesando..." : "Abriendo pasarela de pago..."}
                    </span>
                  ) : selected.key === "free_trial" ? (
                    "Comenzar prueba gratis"
                  ) : (
                    `Suscríbete a ${selected.name}`
                  )}
                </Button>

                <div className="mt-4 text-center">
                  <Button
                    variant="link"
                    className="text-xs text-muted-foreground"
                    onClick={() => {
                      clearBillingState();
                      navigate("/register", { replace: true });
                    }}
                  >
                    Cancelar
                  </Button>
                </div>
              </div>
            </div>
          </div>

          <AutoRenewal />

          {/* Refund guarantee notice */}
          <div className="mt-8 text-center">
            <p className="text-xs text-muted-foreground">
              Todas las suscripciones incluyen 48 horas de garantía de reembolso
              total.{" "}
              <Link
                to="/terms"
                className="underline underline-offset-2 hover:text-foreground transition-colors"
              >
                Consulta nuestros Términos de Servicio para más detalles.
              </Link>
            </p>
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
        <div className="w-full max-w-5xl">
          <Skeleton className="mx-auto mb-8 h-10 w-56 rounded-md" />
          <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
            <div className="grid gap-4 sm:grid-cols-2">
              {Array.from({ length: 4 }).map((_, i) => (
                <Skeleton key={i} className="h-36 w-full rounded-xl" />
              ))}
            </div>
            <Skeleton className="h-[500px] w-full rounded-xl" />
          </div>
        </div>
      </main>
    </div>
  );
};

export default Billing;
