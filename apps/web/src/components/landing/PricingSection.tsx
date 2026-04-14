import { Button } from "@/components/ui/button";
import { Check } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { setBillingRequired, setSelectedBillingPlan } from "@/lib/billing";

const plans = [
  {
    name: "Plan Base",
    price: "39,000",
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
    price: "89,000",
    description: "Aprendizaje acompañado con instructores y mentorías.",
    features: [
      "Todo del Plan Base",
      "Videos explicativos",
      "Instructores en vivo",
      "Monitorias academicas",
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
    <section className="py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-16 text-center">
          <h2 className="mb-4 text-3xl font-bold text-foreground">Planes</h2>
          <p className="text-muted-foreground max-w-xl mx-auto">
            Elige el plan que se ajuste a tu forma de aprender.
          </p>
        </div>

        <div className="mx-auto grid max-w-3xl gap-6 md:grid-cols-2">
          {plans.map((plan) => (
            <div
              key={plan.name}
              className={`relative rounded-lg border p-6 transition-all ${
                plan.highlighted
                  ? "border-primary/40 bg-primary/5 shadow-lg shadow-primary/5"
                  : "border-border/50 bg-card/30"
              }`}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-primary px-3 py-0.5 text-[10px] font-semibold text-primary-foreground uppercase tracking-wider">
                  Recomendado
                </div>
              )}
              <h3 className="mb-1 text-lg font-bold text-foreground">{plan.name}</h3>
              <p className="mb-4 text-sm text-muted-foreground">{plan.description}</p>
              <div className="mb-6">
                <span className="text-3xl font-extrabold text-foreground">${plan.price}</span>
                <span className="text-sm text-muted-foreground"> COP/mes</span>
              </div>
              <ul className="mb-8 space-y-2.5">
                {plan.features.map((feature) => (
                  <li key={feature} className="flex items-start gap-2 text-sm text-muted-foreground">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                    {feature}
                  </li>
                ))}
              </ul>
              <Button
                className={`w-full ${
                  plan.highlighted
                    ? "bg-primary text-primary-foreground hover:bg-primary/90"
                    : "border-primary/30 text-foreground hover:bg-primary/10 hover:text-primary"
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
