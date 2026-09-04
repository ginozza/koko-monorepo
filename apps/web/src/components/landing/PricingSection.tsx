import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Check, MessageCircle } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { setBillingRequired, setSelectedBillingPlan } from "@/lib/billing";

// Características compartidas por todos los planes (mismos nombres, mismo orden)
const SHARED_FEATURES = [
  { icon: "check", text: "Clases textuales con teoría rigurosa" },
  { icon: "check", text: "Ejercicios interactivos y quizzes" },
  { icon: "check", text: "Exámenes y proyectos evaluados" },
  { icon: "check", text: "Certificados de completación" },
  { icon: "check", text: "Ejecuta código desde el navegador" },
  { icon: "check", text: "Preparación para parciales" },
  { icon: "whatsapp", text: "Comunidad de WhatsApp" },
];

type PlanFeature = {
  icon: "check" | "whatsapp";
  text: string;
};

type Plan = {
  id: string;
  name: string;
  price: string;
  originalPrice?: string;
  numericPrice: number;
  description: string;
  sharedFeatures: PlanFeature[];
  exclusiveFeatures: PlanFeature[];
  labQuota: string;
  labQuotaDetail: string;
  mentoring: string;
  cta: string;
  variant: "outline" | "default";
  highlighted: boolean;
  comingSoon?: boolean;
};

const plans: Plan[] = [
  {
    id: "base",
    name: "Base",
    price: "14.9k",
    originalPrice: "19.9k",
    numericPrice: 14900,
    description: "Aprende a tu ritmo con contenido técnico de calidad.",
    sharedFeatures: SHARED_FEATURES,
    exclusiveFeatures: [
      { icon: "check", text: "Monitorías académicas disponibles por sesión (tarifa adicional)" },
    ],
    labQuota: "1 parcial cada 24 h",
    labQuotaDetail: "Desbloqueos nuevos de Koko Lab",
    mentoring: "Por sesión (tarifa adicional)",
    cta: "Suscríbete a Base",
    variant: "outline",
    highlighted: false,
  },
  {
    id: "pro",
    name: "Pro",
    price: "59k",
    originalPrice: "79k",
    numericPrice: 59000,
    description: "Todo lo de Base más monitorías académicas incluidas.",
    sharedFeatures: SHARED_FEATURES,
    exclusiveFeatures: [
      { icon: "check", text: "Monitorías académicas incluidas (~3/mes, 2 h c/u)" },
    ],
    labQuota: "10 por día",
    labQuotaDetail: "Desbloqueos nuevos de Koko Lab",
    mentoring: "Incluidas (~3/mes)",
    cta: "Suscríbete a Pro",
    variant: "default",
    highlighted: true,
  },
  {
    id: "plus",
    name: "Plus",
    price: "89k",
    originalPrice: "119k",
    numericPrice: 89000,
    description: "Todo lo de Pro más cursos en video con mayor detalle.",
    sharedFeatures: SHARED_FEATURES,
    exclusiveFeatures: [
      { icon: "check", text: "Monitorías académicas incluidas (≈3/mes, 2 h c/u)" },
      { icon: "check", text: "Cursos en formato de video con mayor detalle" },
    ],
    labQuota: "Ilimitados",
    labQuotaDetail: "Desbloqueos nuevos de Koko Lab",
    mentoring: "Incluidas (~3/mes)",
    cta: "Próximamente",
    variant: "outline",
    highlighted: false,
    comingSoon: true,
  },
];

const formatCOP = (amount: number): string => {
  return amount.toLocaleString("es-CO");
};

const WhatsappIcon = () => (
  <svg
    className="mt-0.5 h-4 w-4 flex-shrink-0 text-[#25D366]"
    viewBox="0 0 24 24"
    fill="currentColor"
    aria-hidden="true"
  >
    <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413z" />
  </svg>
);

const PricingSection = ({ hideHeading = false }: { hideHeading?: boolean }) => {
  const navigate = useNavigate();
  const [billingMode, setBillingMode] = useState<"monthly" | "semester" | "duo">("monthly");

  const startSubscription = (planId: string, comingSoon?: boolean) => {
    if (comingSoon) return;
    setSelectedBillingPlan(planId);
    setBillingRequired(true);
    navigate(`/billing?plan=${planId}&mode=${billingMode}`);
  };

  const getMonthlyPrice = (plan: Plan): string => {
    if (billingMode === "monthly") return `$${plan.price}`;
    
    // Semestral: 10% descuento
    if (billingMode === "semester") {
      const discounted = Math.round(plan.numericPrice * 0.90);
      return `$${(discounted / 1000).toFixed(1).replace(".0", "")}k`;
    }

    // Pareja: 20% descuento (ej. 14.9k -> 11.9k)
    if (billingMode === "duo") {
      const discounted = Math.round(plan.numericPrice * 0.80);
      return `$${(discounted / 1000).toFixed(1).replace(".0", "")}k`;
    }
    
    return `$${plan.price}`;
  };

  const getSavings = (plan: Plan): string | null => {
    if (billingMode === "monthly") return null;
    if (billingMode === "semester") {
      const monthlyDiscounted = Math.round(plan.numericPrice * 0.90);
      const totalSemester = monthlyDiscounted * 6;
      return `($${formatCOP(totalSemester)} total a pagar semestral)`;
    }
    if (billingMode === "duo") {
      const monthlyDiscounted = Math.round(plan.numericPrice * 0.80);
      const totalDuo = monthlyDiscounted * 2;
      return `($${formatCOP(totalDuo)} total a pagar al mes por 2 cuentas)`;
    }
    return null;
  };

  return (
    <section className={hideHeading ? "py-0 bg-ivory" : "py-24 bg-ivory"}>
      <div className="container mx-auto px-4 md:px-8">
        {!hideHeading && (
          <div className="mb-16 text-center">
            <h2 className="mb-4 text-3xl font-semibold tracking-tight text-foreground">Planes</h2>
            <p className="text-warm-gray max-w-xl mx-auto leading-relaxed">
              Elige el plan que se ajuste a tu forma de aprender.
            </p>
          </div>
        )}

        <div className="flex items-center justify-center gap-3 mb-8 flex-wrap">
          <div className="inline-flex items-center rounded-xl border border-border/50 bg-card p-1">
            <button
              onClick={() => setBillingMode("monthly")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                billingMode === "monthly"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Mensual
            </button>
            <button
              onClick={() => setBillingMode("semester")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                billingMode === "semester"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Semestral
            </button>
            <button
              onClick={() => setBillingMode("duo")}
              className={`px-4 py-2 rounded-lg text-sm font-medium transition-all ${
                billingMode === "duo"
                  ? "bg-primary text-primary-foreground shadow-sm"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              En Pareja
            </button>
          </div>
          {billingMode === "semester" && (
            <span className="bg-terracotta/10 text-terracotta text-xs rounded-full px-2 py-0.5 font-semibold">
              Ahorra 10%
            </span>
          )}
          {billingMode === "duo" && (
            <span className="bg-[#25D366]/10 text-[#25D366] text-xs rounded-full px-2 py-0.5 font-semibold">
              Ahorra 20% cada uno
            </span>
          )}
        </div>

        <div className="mx-auto grid max-w-5xl gap-6 md:grid-cols-2 lg:grid-cols-3">
          {plans.map((plan) => (
            <div
              key={plan.id}
              className={`relative rounded-xl border p-6 transition-all ${
                plan.highlighted
                  ? "border-terracotta/40 bg-[#f0eee4] ring-shadow"
                  : "border-cream-border bg-ivory shadow-sm"
              } ${plan.comingSoon ? "opacity-75" : ""}`}
            >
              {plan.highlighted && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-terracotta px-3 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                  Recomendado
                </div>
              )}
              {plan.comingSoon && (
                <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-muted-foreground/70 px-3 py-0.5 text-[10px] font-semibold text-white uppercase tracking-wider">
                  Próximamente
                </div>
              )}

              <h3 className="mb-1 text-lg font-bold text-foreground">{plan.name}</h3>
              <p className="mb-4 text-sm text-warm-gray">{plan.description}</p>

              <div className="mb-6">
                <span className="text-3xl font-extrabold text-foreground">
                  {plan.originalPrice && (
                    <span className="text-lg line-through text-muted-foreground mr-2 font-medium">
                      ${plan.originalPrice}
                    </span>
                  )}
                  {getMonthlyPrice(plan)}
                </span>
                <span className="text-sm text-warm-gray">
                  {billingMode === "semester" ? " COP/mes semestral" : billingMode === "duo" ? " COP c/u al mes" : " COP/mes"}
                </span>
                {billingMode !== "monthly" && (
                  <div className="mt-1 text-xs text-warm-gray font-medium">
                    {getSavings(plan)}
                  </div>
                )}
              </div>

              <div className={`mb-6 rounded-lg border px-4 py-3 ${plan.highlighted ? "border-terracotta/25 bg-terracotta/5" : "border-cream-border bg-card/60"}`}>
                <p className="text-xs font-medium text-muted-foreground">Koko Lab</p>
                <p className="mt-1 text-lg font-semibold tracking-tight text-foreground">{plan.labQuota}</p>
                <p className="mt-1 text-xs leading-5 text-warm-gray">{plan.labQuotaDetail}</p>
              </div>

              {/* Características compartidas */}
              <ul className="mb-3 space-y-2.5">
                {plan.sharedFeatures.map((feature) => (
                  <li key={feature.text} className="flex items-start gap-2 text-sm text-warm-gray">
                    {feature.icon === "whatsapp" ? (
                      <WhatsappIcon />
                    ) : (
                      <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-success" />
                    )}
                    {feature.text}
                  </li>
                ))}
              </ul>

              {/* Separador visual */}
              <div className="my-3 border-t border-cream-border" />

              {/* Características exclusivas del plan */}
              <ul className="mb-8 space-y-2.5">
                {plan.exclusiveFeatures.map((feature) => (
                  <li key={feature.text} className="flex items-start gap-2 text-sm text-warm-gray">
                    <Check className="mt-0.5 h-4 w-4 flex-shrink-0 text-terracotta" />
                    {feature.text}
                  </li>
                ))}
              </ul>

              <Button
                className={`w-full ${
                  plan.comingSoon
                    ? "cursor-not-allowed opacity-60 bg-muted text-muted-foreground border-cream-border"
                    : plan.highlighted
                    ? "bg-terracotta text-white hover:bg-terracotta-hover ring-shadow"
                    : "border-cream-border text-foreground hover:bg-[#f0eee4] hover:text-terracotta bg-ivory"
                }`}
                variant={plan.comingSoon ? "outline" : plan.variant}
                onClick={() => startSubscription(plan.id, plan.comingSoon)}
                disabled={plan.comingSoon}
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
