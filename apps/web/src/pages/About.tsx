import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import {
  Lightbulb,
  Eye,
  BookOpen,
  Terminal,
  Layers,
  Users,
  ShieldCheck,
  DollarSign,
} from "lucide-react";

const mentorCards = [
  {
    name: "Juan Simancas",
    iconItemID: "icon-arc-crown",
    role: "Fundador y Lider Academico",
    house: "Casa de Compiladores, Sistemas Operativos e IA",
  },
  {
    name: "Malak Sánchez",
    iconItemID: "icon-quantum-scan",
    role: "Cofundador y Lider Academico",
    house: "Casa de Sistemas Operativos e IA",
    background: "Ex monitor academico universitario.",
  },
  {
    name: "Daniel Bonnett",
    iconItemID: "icon-stack-rider",
    role: "Cofundador y Lider Academico",
    house: "Casa de Compiladores, Sistemas Operativos e IA",
    background: "Ex monitor academico universitario.",
  },
];

const values = [
  {
    icon: Layers,
    title: "Profundidad sobre velocidad",
    description: "Entender, no memorizar. Preferimos un concepto bien asimilado a diez topics repasados superficialmente.",
  },
  {
    icon: Terminal,
    title: "Practica real",
    description: "Codigo ejecutandose en entornos reales con verificacion automatica, no simulaciones ni tutoriales pasivos.",
  },
  {
    icon: Users,
    title: "Comunidad academica",
    description: "Aprender con otros, ensenar a otros. El conocimiento se consolida cuando se comparte.",
  },
  {
    icon: ShieldCheck,
    title: "Transparencia",
    description: "Perfil de habilidades verificable, no promesas vacias. Cada logro se demuestra con codigo que funciona.",
  },
  {
    icon: DollarSign,
    title: "Accesibilidad",
    description: "Educacion de calidad a precio justo para Latinoamerica, sin barreras de entrada innecesarias.",
  },
];

const philosophyItems = [
  {
    title: "Fundamentos, no frameworks",
    body: "Los bootcamps ensenan frameworks que expiran en pocos anos. Koko ensena los fundamentos — compiladores, sistemas operativos, inteligencia artificial — que siguen siendo relevantes decadas despues. No aprendas React en 8 semanas: aprende como funcionan los lenguajes de programacion para que puedas aprender cualquier framework en dias.",
  },
  {
    title: "Ejecucion real, no simulacion",
    body: "Mientras que la mayoria de plataformas educativas usan entornos simulados o ejercicios de relleno, Koko ejecuta tu codigo en sandboxes reales con casos de prueba rigurosos. Tu codigo compila, corre y se valida contra escenarios del mundo real.",
  },
  {
    title: "Profundidad academica con aplicacion practica",
    body: "No sacrificamos la teoria por la practica ni viceversa. Cada concepto se construye desde sus fundamentos matematicos y computacionales, y se demuestra con implementaciones funcionales que puedes inspeccionar, modificar y ejecutar.",
  },
  {
    title: "Comunidad que valora el entendimiento",
    body: "No somos una plataforma de cursos mas. Somos una comunidad de personas que creen que la ingenieria de software es una disciplina profunda que merece estudio riguroso. Aqui el estatus lo da lo que sabes y puedes demostrar, no el certificado que cuelgas en LinkedIn.",
  },
];

const About = () => {
  return (
    <div className="min-h-screen bg-parchment force-light">
      <LandingHeader />

      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="mb-10 rounded-2xl border border-cream-border bg-ivory px-6 py-8 shadow-sm md:px-8">
          <p className="mb-3 text-sm font-semibold uppercase tracking-[0.2em] text-terracotta">QUIÉNES SOMOS</p>
          <h1 className="text-4xl font-serif font-bold text-foreground">SOBRE KOKO</h1>
          <p className="mt-4 text-sm text-warm-gray">
            Fomentar una comprension profunda de los fundamentos de la computacion mediante practica rigurosa, ejecucion real de codigo y acompanamiento academico de calidad.
          </p>
        </div>

        <div className="grid md:grid-cols-2 gap-8 mb-16">
          <div className="rounded-2xl border border-cream-border bg-ivory p-8 shadow-sm">
            <BookOpen className="h-8 w-8 text-terracotta mb-5" />
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">
              Mision
            </h2>
            <p className="text-base text-warm-gray leading-relaxed">
              Formar profesionales con comprension profunda de los fundamentos de la
              computacion &mdash; compiladores, sistemas operativos e inteligencia
              artificial &mdash; mediante practica rigurosa, ejecucion real de codigo
              y acompanamiento academico de calidad.
            </p>
          </div>
          <div className="rounded-2xl border border-cream-border bg-ivory p-8 shadow-sm">
            <Eye className="h-8 w-8 text-terracotta mb-5" />
            <h2 className="text-2xl font-serif font-semibold text-foreground mb-4">
              Vision
            </h2>
            <p className="text-base text-warm-gray leading-relaxed">
              Ser la plataforma de referencia en Latinoamerica para el aprendizaje
              tecnico avanzado, donde la teoria se demuestra con practica y cada
              estudiante construye un perfil de habilidades verificable.
            </p>
          </div>
        </div>
      </main>

      {/* Philosophy: Why Koko is different */}
      <section className="bg-ivory border-t border-b border-cream-border py-20">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              Por que Koko es diferente
            </h2>
            <p className="text-lg text-warm-gray max-w-2xl mx-auto">
              No somos un bootcamp mas. Nuestra filosofia de aprendizaje parte de
              una conviccion: la comprension profunda vence a la velocidad superficial
              siempre.
            </p>
          </div>

          <div className="space-y-10">
            {philosophyItems.map((item) => (
              <div key={item.title} className="flex gap-5">
                <div className="hidden md:flex mt-1 h-2 w-2 rounded-full bg-terracotta flex-shrink-0" />
                <div>
                  <h3 className="text-xl font-serif font-semibold text-foreground mb-2">
                    {item.title}
                  </h3>
                  <p className="text-warm-gray leading-relaxed">{item.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Values */}
      <section className="py-20">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              Nuestros Valores
            </h2>
            <p className="text-lg text-warm-gray max-w-2xl mx-auto">
              Principios que guian cada decision, cada contenido y cada interaccion
              en Koko.
            </p>
          </div>

          <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {values.map((value) => {
              const Icon = value.icon;
              return (
                <article
                  key={value.title}
                  className="rounded-xl border border-cream-border bg-ivory p-6 shadow-sm hover:shadow-md transition-shadow"
                >
                  <Icon className="h-6 w-6 text-terracotta mb-4" />
                  <h3 className="text-lg font-bold text-foreground mb-2">
                    {value.title}
                  </h3>
                  <p className="text-sm text-warm-gray leading-relaxed">
                    {value.description}
                  </p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Team */}
      <section className="bg-ivory border-t border-b border-cream-border py-20">
        <div className="container mx-auto px-4 max-w-4xl">
          <div className="text-center mb-14">
            <h2 className="text-3xl md:text-4xl font-serif font-bold text-foreground mb-4">
              Quienes somos
            </h2>
            <p className="text-lg text-warm-gray max-w-2xl mx-auto">
              Fundado por ex-monitores academicos universitarios.
              Ingenieros apasionados por la ensenanza que creen que la mejor forma de
              aprender es ensenar.
            </p>
          </div>

          <div className="grid gap-6 md:grid-cols-3">
            {mentorCards.map((mentor) => (
              <article
                key={mentor.name}
                className="rounded-xl border border-cream-border bg-parchment p-6 shadow-sm"
              >
                <div className="mb-4">
                  <ProfileAvatar
                    iconItemID={mentor.iconItemID}
                    className="h-14 w-14"
                  />
                </div>
                <p className="text-lg font-bold text-foreground">{mentor.name}</p>
                <p className="mt-1 text-sm italic text-terracotta">{mentor.role}</p>
                <p className="mt-2 text-sm text-warm-gray leading-relaxed">
                  {mentor.house}
                </p>
                {mentor.background && (
                  <p className="mt-2 text-sm text-warm-gray leading-relaxed">
                    {mentor.background}
                  </p>
                )}
              </article>
            ))}
          </div>
        </div>
      </section>

      <LandingFooter />
    </div>
  );
};

export default About;
