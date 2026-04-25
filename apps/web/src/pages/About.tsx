import LandingHeader from "@/components/landing/LandingHeader";
import LandingFooter from "@/components/landing/LandingFooter";
import { Ghost, Code, Cpu, Brain, Users } from "lucide-react";
import ProfileAvatar from "@/components/profile/ProfileAvatar";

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
    background: "Ex monitor académico de la Universidad del Magdalena.",
  },
  {
    name: "Daniel Bonnett",
    iconItemID: "icon-stack-rider",
    role: "Cofundador y Lider Academico",
    house: "Casa de Compiladores, Sistemas Operativos e IA",
    background: "Ex monitor académico de la Universidad del Magdalena.",
  },
];

const About = () => {
  return (
    <div className="min-h-screen bg-parchment">
      <LandingHeader />
      <main className="container mx-auto px-4 py-20 max-w-4xl">
        <div className="text-center mb-16">
          <div className="inline-flex items-center justify-center h-20 w-20 rounded-2xl bg-terracotta/10 text-terracotta mb-6">
            <Ghost className="h-10 w-10" />
          </div>
          <h1 className="text-5xl font-serif font-bold text-foreground mb-4">Sobre Koko</h1>
          <p className="text-xl text-warm-gray max-w-2xl mx-auto italic">
            "Convertimos estudio en dominio técnico y práctico."
          </p>
        </div>

        <div className="grid gap-12 text-warm-gray">
          <section className="space-y-4">
            <h2 className="text-3xl font-serif font-semibold text-foreground">Nuestra Misión</h2>
            <p className="text-lg leading-relaxed">
              Koko nació de la necesidad de democratizar el conocimiento de bajo nivel y la teoría avanzada de computación. Nos enfocamos en las áreas que definen a un ingeniero de software excepcional: Compiladores, Sistemas Operativos e Inteligencia Artificial.
            </p>
          </section>

          <div className="grid md:grid-cols-2 gap-8 py-8">
            <div className="p-6 rounded-xl border border-cream-border bg-ivory shadow-sm">
              <Code className="h-6 w-6 text-terracotta mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">Ejecución Real</h3>
              <p className="text-sm">No nos conformamos con teoría pasiva. Cada lección incluye sandboxes donde tu código se evalúa contra casos reales.</p>
            </div>
            <div className="p-6 rounded-xl border border-cream-border bg-ivory shadow-sm">
              <Cpu className="h-6 w-6 text-terracotta mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">Bajo Nivel</h3>
              <p className="text-sm">Entendemos la importancia de saber qué pasa en el hardware. Desde C/C++ hasta ensamblador y Kernel space.</p>
            </div>
            <div className="p-6 rounded-xl border border-cream-border bg-ivory shadow-sm">
              <Brain className="h-6 w-6 text-terracotta mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">Rigor Académico</h3>
              <p className="text-sm">Nuestros contenidos se apoyan en materiales reales de universidades y programas académicos.</p>
            </div>
            <div className="p-6 rounded-xl border border-cream-border bg-ivory shadow-sm">
              <Users className="h-6 w-6 text-terracotta mb-4" />
              <h3 className="text-xl font-bold text-foreground mb-2">Mentoría Humana</h3>
              <p className="text-sm">Conectamos estudiantes con monitores expertos para validar conocimientos y resolver dudas complejas.</p>
            </div>
          </div>

          <section className="space-y-4 border-t border-cream-border pt-12">
            <h2 className="text-3xl font-serif font-semibold text-foreground">Mentores académicos</h2>
            <div className="grid gap-5 md:grid-cols-3">
              {mentorCards.map((mentor) => (
                <article key={mentor.name} className="rounded-xl border border-cream-border bg-ivory p-5 shadow-sm">
                  <div className="mb-4">
                    <ProfileAvatar iconItemID={mentor.iconItemID} className="h-12 w-12" />
                  </div>
                  <p className="text-lg font-semibold text-foreground">{mentor.name}</p>
                  <p className="mt-1 text-sm italic text-foreground/50">{mentor.role}</p>
                  <p className="mt-1 text-sm text-warm-gray">{mentor.house}</p>
                  {mentor.background ? <p className="mt-1 text-sm text-warm-gray">{mentor.background}</p> : null}
                </article>
              ))}
            </div>
          </section>

          <section className="space-y-4 border-t border-cream-border pt-12">
            <h2 className="text-3xl font-serif font-semibold text-foreground">Nuestro Enfoque</h2>
            <p className="text-lg leading-relaxed">
              En Koko creemos que el aprendizaje autodidacta no tiene por qué ser solitario ni superficial. Combinamos la flexibilidad de una plataforma digital con la profundidad de un currículo universitario y el feedback constante de una comunidad técnica vibrante.
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
};

export default About;
