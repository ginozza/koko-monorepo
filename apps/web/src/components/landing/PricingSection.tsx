import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { setBillingRequired, setSelectedBillingPlan } from "@/lib/billing";

type Plan = {
  name: string;
  price: string;
  numericPrice: number;
  description: string;
  features: string[];
  cta: string;
  variant: "outline" | "default";
  highlighted: boolean;
};

const plans: Plan[] = [
  {
    name: "Base",
    price: "29k",
    numericPrice: 29000,
    description: "Contenido textual. Aprende a tu ritmo.",
    features: [
      "Contenido 100% textual: lecturas, teoria y ejercicios",
      "Acceso a todos los cursos y rutas",
      "Ejercicios interactivos y quizzes",
      "Foro y comunidad",
      "Laboratorios con cuota limitada",
      "Gamificacion y progreso",
    ],
    cta: "Suscribete a Plan Base",
    variant: "outline" as const,
    highlighted: false,
  },
  {
    name: "Pro",
    price: "69k",
    numericPrice: 69000,
    description: "Videos, monitorias grupales y sandbox ilimitado.",
    features: [
      "Todo lo de Base + videos y material audiovisual",
      "Monitorias grupales incluidas",
      "Laboratorios y sandbox ilimitados",
      "Revision automatica de ejercicios",
      "Feedback y preparacion para parciales",
      "Clases grabadas disponibles 24/7",
    ],
    cta: "Suscribete a Plan Pro",
    variant: "default" as const,
    highlighted: true,
  },
  {
    name: "Plus",
    price: "99k",
    numericPrice: 99000,
    description: "Videos, monitorias y atencion prioritaria.",
    features: [
      "Todo lo de Pro (videos y monitorias incluidas)",
      "Asesorias en grupos reducidos (max. 5 personas)",
      "Revision de codigo prioritaria por monitores",
      "Acompanamiento en proyectos de curso",
      "Rutas de aprendizaje personalizadas por perfil",
      "Preparacion intensiva para examenes",
      "Sesiones de mentoria garantizadas (min. 2/mes)",
    ],
    cta: "Suscríbete a Plan Plus",
    variant: "outline" as const,
    highlighted: false,
  },
];

const monthlyPriceFromKey = (priceKey: string): number => {
  const plan = plans.find((p) => p.price === priceKey);
  return plan ? plan.numericPrice : 0;
};

const formatCOP = (amount: number): string => {
  return amount.toLocaleString("es-CO");
};

const PricingSection = ({ hideHeading = false }: { hideHeading?: boolean }) => {
  const navigate = useNavigate();
  const [isSemester, setIsSemester] = useState(false);

  const startSubscription = (planName: string) => {
    const lower = planName.toLowerCase();
    let plan = "base";
    if (lower.includes("prueba") || lower.includes("gratis")) plan = "free_trial";
    if (lower.includes("pro")) plan = "pro";
    if (lower.includes("plus")) plan = "plus";
    setSelectedBillingPlan(plan);
    setBillingRequired(true);
    navigate(`/billing?plan=${plan}`);
  };

  const getMonthlyPrice = (plan: Plan): string => {
    if (plan.price === "0") return "Gratis";
    if (!isSemester) return `$${plan.price}`;
    const discounted = Math.round(plan.numericPrice * 0.90);
    const formatted = discounted >= 1000
      ? `${Math.round(discounted / 1000)}k`
      : `${discounted}`;
    return `$${formatted}`;
  };

  const getSavings = (plan: Plan): string | null => {
    if (plan.price === "0" || !isSemester) return null;
    const monthlyDiscounted = Math.round(plan.numericPrice * 0.90);
    const saving = monthlyDiscounted * 6 * 0.10 / 0.90;
    return `($${formatCOP(Math.round(saving))} de ahorro)`;
  };

  return (
    <section className={hideHeading ? "py-0 bg-parchment" : "py-24 bg-parchment"}>
      <div className="container mx-auto px-4 md:px-8">
        {!hideHeading && (
          <div className="mb-16 text-center">
            <h2 className="mb-4 text-3xl font-serif font-medium text-foreground">Planes</h2>
            <p className="text-warm-gray max-w-xl mx-auto leading-relaxed">
              Elige el plan que se ajuste a tu forma de aprender.
            </p>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 mb-8">
          <div className="inline-flex items-center rounded-xl border border-border/50 bg-card p-1">
            <button
              onClick={() => setIsSemester(false)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                !isSemester
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Mensual
            </button>
            <button
              onClick={() => setIsSemester(true)}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                isSemester
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Semestral
            </button>
          </div>
          {isSemester && (
            <span className="bg-terracotta/10 text-terracotta text-xs rounded-full px-2 py-0.5 font-semibold">
              Ahorra 10%
            </span>
          )}
        </div>

        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-xl border p-6 transition-all ${
                plan.highlighted
                  ? "border-terracotta/40 bg-[#f0eee4] ring-shadow"
                  : "border-cream-border bg-ivory shadow-sm"
              }`}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-terracotta px-3 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                  Recomendado
                </div>
              )}
              <h3 className="mb-1 text-lg font-bold text-foreground">{plan.name}</h3>
              <p className="mb-4 text-sm text-warm-gray">{plan.description}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold text-foreground">
                  {getMonthlyPrice(plan)}
                </span>
                {plan.price !== "0" && (
                  <span className="text-sm text-warm-gray">{isSemester ? " COP/mes semestral" : " COP/mes"}</span>
                )}
                {isSemester && plan.price !== "0" && (
                  <div className="mt-1">
                    <div className="text-xs text-warm-gray font-medium">
                      {getSavings(plan)}
                    </div>
                  </div>
                )}
              </div>
              <ul className="mb-8 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-warm-gray">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                className={`w-full ${
                  plan.highlighted
                    ? "bg-terracotta text-white hover:bg-terracotta-hover ring-shadow"
                    : "border-cream-border text-foreground hover:bg-[#f0eee4] hover:text-terracotta bg-ivory"
                }`}
                variant={plan.variant}
                onClick={() => startSubscription(plan.name)}
              >
                {plan.cta}
              </Button>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PricingSection;
