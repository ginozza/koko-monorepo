import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { setBillingRequired, setSelectedBillingPlan } from "@/lib/billing";

const plans = [
  {
    name: "Plan Base",
    price: "39.000",
    description: "Todo lo esencial para aprender a tu ritmo.",
    features: [
      "Teoría completa",
      "Ejercicios, exámenes y proyectos",
      "Ejecución real de código",
      "Acceso a la comunidad",
    ],
    cta: "Comenzar ahora",
    variant: "outline" as const,
    highlighted: false,
  },
  {
    name: "Plan Guiado",
    price: "99.000",
    previousPrice: "129.000",
    description: "Aprendizaje acompañado con instructores y mentorías.",
    features: [
      "Todo del Plan Base",
      "Videos explicativos",
      "Instructores en vivo",
      "Monitorías académicas",
      "Laboratorios guiados",
      "Solución de exámenes y solicitudes de ejercicios",
    ],
    cta: "Obtener Plan Guiado",
    variant: "default" as const,
    highlighted: true,
  },
];

const PricingSection = () => {
  const navigate = useNavigate();

  const startSubscription = (planName: string) => {
    const plan = planName.toLowerCase().includes("guiado") ? "guided" : "base";
    setSelectedBillingPlan(plan);
    setBillingRequired(true);
    navigate(`/billing?plan=${plan}`);
  };

  return (
    <section className="py-24 bg-parchment">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-serif font-medium text-foreground">Planes</h2>
          <p className="text-warm-gray max-w-xl mx-auto leading-relaxed">
            Elige el plan que se ajuste a tu forma de aprender.
          </p>
        </div>

        <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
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
                <span className="text-3xl font-extrabold text-foreground">${plan.price}</span>
                {"previousPrice" in plan && plan.previousPrice ? (
                  <span className="ml-2 text-lg font-semibold text-warm-gray/70 line-through">${plan.previousPrice}</span>
                ) : null}
                <span className="text-sm text-warm-gray"> COP/mes</span>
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
