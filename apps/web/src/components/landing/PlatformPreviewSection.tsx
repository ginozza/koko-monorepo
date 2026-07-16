import FanCarousel from "@/components/landing/FanCarousel";
import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { Code2, Trophy, Users } from "lucide-react";

const screenshots = [
  { src: "01_dashboard.png", alt: "Panel principal de Koko", label: "Panel Principal" },
  { src: "04_courses_list.png", alt: "Catálogo de cursos", label: "Catálogo de Cursos" },
  { src: "06_course_workspace.png", alt: "Workspace con editor de código", label: "Workspace Interactivo" },
  { src: "09_live_mentoring.png", alt: "Monitorías en vivo", label: "Monitorías en Vivo" },
  { src: "11_rankings.png", alt: "Rankings y competencias", label: "Rankings" },
  { src: "06b_course_badge.png", alt: "Insignias y logros", label: "Insignias y Logros" },
  { src: "10_community_threads.png", alt: "Comunidad de estudiantes", label: "Comunidad" },
  { src: "07_profile.png", alt: "Perfil de usuario", label: "Perfil" },
];

const highlights = [
  {
    icon: Code2,
    title: "Editor integrado con sandbox",
    description:
      "Escribe, compila y ejecuta codigo real sin instalar nada. El sistema evalua automaticamente tu solucion contra casos de prueba y te da feedback inmediato.",
  },
  {
    icon: Trophy,
    title: "Progreso y gamificacion",
    description:
      "Gana XP, mantén tu racha, desbloquea logros y compite en el ranking semanal. Tu perfil crece con cada ejercicio que completas.",
  },
  {
    icon: Users,
    title: "Monitorias en vivo",
    description:
      "Sesiones grupales con monitores que te explican con tu propio codigo. Pregunta en el momento y recibe ayuda personalizada.",
  },
];

const PlatformPreviewSection = () => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.05 });

  return (
    <section className="border-t border-cream-border bg-parchment py-24">
      <div className="container mx-auto px-4 md:px-8">
        <div className="mb-12">
          <h2 className="mb-3 text-3xl font-semibold tracking-tight text-foreground">
            La plataforma por dentro
          </h2>
          <p className="max-w-lg leading-relaxed text-warm-gray">
            Un vistazo real a como se ve estudiar en Koko: editor, ejercicios,
            gamificacion y monitorias. Todo integrado en un solo lugar.
          </p>
        </div>

        <FanCarousel
          images={screenshots}
          className="mb-14"
        />

        <div
          ref={ref}
          className="grid gap-8 md:grid-cols-3"
          style={{
            opacity: isVisible ? 1 : 0,
            transform: isVisible ? "translateY(0)" : "translateY(16px)",
            transition: "all 600ms cubic-bezier(0.16, 1, 0.3, 1)",
          }}
        >
          {highlights.map((item) => (
            <div key={item.title} className="group">
              <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-[#f0eee4] text-terracotta transition-transform group-hover:scale-110">
                <item.icon className="h-5 w-5" />
              </div>
              <h3 className="mb-2 text-base font-semibold text-foreground">
                {item.title}
              </h3>
              <p className="text-sm leading-relaxed text-warm-gray">
                {item.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};

export default PlatformPreviewSection;
