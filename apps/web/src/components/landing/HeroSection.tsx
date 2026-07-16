import { Button } from "@/components/ui/button";
import { ArrowRight, Code2, BookOpen, CheckCircle2, Terminal } from "lucide-react";
import { Link } from "react-router-dom";
import useEmblaCarousel from "embla-carousel-react";
import { useEffect, useState } from "react";

const HeroSection = () => {
  const [emblaRef, emblaApi] = useEmblaCarousel({ loop: true });
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [entered, setEntered] = useState(false);

  useEffect(() => {
    const t = setTimeout(() => setEntered(true), 100);
    return () => clearTimeout(t);
  }, []);

  useEffect(() => {
    if (!emblaApi) return;
    const onSelect = () => {
      setSelectedIndex(emblaApi.selectedScrollSnap());
    };
    emblaApi.on("select", onSelect);

    const intervalId = setInterval(() => {
      emblaApi.scrollNext();
    }, 5000);

    return () => {
      emblaApi.off("select", onSelect);
      clearInterval(intervalId);
    };
  }, [emblaApi]);

  const slides = [
    {
      title: "Teoría y Lectura",
      icon: <BookOpen className="h-4 w-4 text-terracotta" />,
      filename: "teoria_compiladores.md",
      content: (
        <div className="space-y-4 text-[#4b4b4b]">
          <h3 className="text-xl font-serif text-terracotta">1.2 El Análisis Sintáctico</h3>
          <p className="text-sm leading-relaxed">
            El analizador sintáctico (parser) obtiene una cadena de tokens del analizador léxico y verifica que la cadena pueda ser generada por la gramática del lenguaje fuente.
          </p>
          <div className="p-3 bg-[#f0eee4] rounded border border-cream-border/50 text-xs italic">
            "Una gramática libre de contexto es la base para definir la estructura jerárquica del código."
          </div>
        </div>
      )
    },
    {
      title: "Editor y práctica",
      icon: <Code2 className="h-4 w-4 text-terracotta" />,
      filename: "parser.rs",
      content: (
        <pre className="overflow-hidden font-mono text-sm leading-relaxed text-[#4b4b4b]">
          <code>
            <span className="block"><span className="text-[#a626a4]">pub fn</span> <span className="text-[#4078f2]">parse_expression</span>(input: <span className="text-[#986801]">&amp;</span>str) -&gt; <span className="text-[#c18401]">Result</span>&lt;Expr, Error&gt; {'{'}</span>
            <span className="block pl-4"><span className="text-[#a626a4]">let</span> <span className="text-[#a626a4]">mut</span> tokens <span className="text-[#986801]">=</span> Lexer::new(input);</span>
            <span className="block pl-4"><span className="text-[#a626a4]">let</span> <span className="text-[#a626a4]">mut</span> ast <span className="text-[#986801]">=</span> Parser::new(tokens);</span>
            <span className="block pl-4"></span>
            <span className="block pl-4"><span className="text-[#a626a4]">match</span> ast.build_lr_automaton() {'{'}</span>
            <span className="block pl-8"><span className="text-[#c18401]">Ok</span>(tree) <span className="text-[#986801]">=&gt;</span> {'{'}</span>
            <span className="block pl-12"><span className="text-[#0184bc]">println!</span>(<span className="text-[#50a14f]">"AST generated successfully."</span>);</span>
            <span className="block pl-12"><span className="text-[#c18401]">Ok</span>(tree)</span>
            <span className="block pl-8">{'}'}</span>
            <span className="block pl-8"><span className="text-[#c18401]">Err</span>(e) <span className="text-[#986801]">=&gt;</span> <span className="text-[#c18401]">Err</span>(e),</span>
            <span className="block pl-4">{'}'}</span>
            <span className="block">{'}'}</span>
          </code>
        </pre>
      )
    },
    {
      title: "Evaluación de conocimientos",
      icon: <CheckCircle2 className="h-4 w-4 text-terracotta" />,
      filename: "quiz_capitulo1.json",
      content: (
        <div className="space-y-4 text-[#4b4b4b]">
          <p className="font-medium">¿Cuál es la función principal del análisis léxico?</p>
          <div className="space-y-2">
            <div className="flex items-center gap-3 p-3 rounded border border-terracotta bg-terracotta/5 text-sm">
              <div className="h-4 w-4 rounded-full border-4 border-terracotta" />
              <span>Convertir caracteres en tokens significativos</span>
            </div>
            <div className="flex items-center gap-3 p-3 rounded border border-cream-border text-sm opacity-60">
              <div className="h-4 w-4 rounded-full border border-warm-gray" />
              <span>Generar el código binario directamente</span>
            </div>
          </div>
        </div>
      )
    },
    {
      title: "Laboratorios prácticos",
      icon: <Terminal className="h-4 w-4 text-terracotta" />,
      filename: "shell_sandbox",
      isFullBleed: true,
      content: (
        <div className="bg-slate-950 h-full w-full p-6 font-mono text-xs text-slate-200 border-none rounded-none">
          <div className="flex gap-1.5 mb-4">
            <div className="w-2.5 h-2.5 rounded-full bg-red-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-amber-500/80" />
            <div className="w-2.5 h-2.5 rounded-full bg-emerald-500/80" />
          </div>
          <div className="space-y-1">
            <p className="text-emerald-400">koko@sandbox:~$ <span className="text-slate-200">ls -la</span></p>
            <p className="opacity-80">total 12</p>
            <p className="opacity-80">drwxr-xr-x  2 koko koko 4096 Apr 24 18:00 .</p>
            <p className="opacity-80">drwxr-xr-x 12 koko koko 4096 Apr 24 18:00 ..</p>
            <p className="opacity-80">-rw-r--r--  1 koko koko  124 Apr 24 18:00 main.c</p>
            <p className="pt-3 text-emerald-400">koko@sandbox:~$ <span className="text-slate-200">gcc main.c -o out</span></p>
            <p className="text-emerald-400">koko@sandbox:~$ <span className="text-slate-200">./out</span></p>
            <p className="pt-2 text-white font-bold animate-pulse">&gt; Hello from Kernel Space!</p>
            <p className="text-emerald-400">koko@sandbox:~$ <span className="animate-blink">_</span></p>
          </div>
        </div>
      )
    }
  ];

  return (
    <section className="relative flex min-h-[90vh] items-center overflow-hidden pt-16 bg-parchment">
      <div className="pointer-events-none absolute inset-0 opacity-40">
        <div className="absolute left-[10%] top-1/4 h-[400px] w-[400px] rounded-[40%] bg-terracotta/5 blur-3xl" />
        <div className="absolute right-[20%] top-2/3 h-[500px] w-[500px] rounded-[50%] bg-[#d2cdb8]/40 blur-3xl" />
      </div>

      <div className="container relative mx-auto px-4 md:px-8">
        <div className="grid gap-12 lg:grid-cols-2 lg:gap-16 items-center">
          <div
            className="max-w-2xl"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(20px)",
              transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1)",
            }}
          >
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-terracotta/20 bg-terracotta/5 px-4 py-1.5 text-xs font-medium text-terracotta">
              Academia Koko
            </div>
            <h1 className="mb-6 text-4xl font-serif font-medium leading-[1.1] tracking-tight text-foreground md:text-5xl lg:text-[64px]">
              Construye bases solidas para tu carrera.
            </h1>
            <p className="mb-8 text-lg text-warm-gray leading-relaxed max-w-[500px]">
              Cursos rigurosos en compiladores, sistemas operativos e inteligencia artificial. Estudia a tu propio ritmo, ejecuta codigo real y consolida tu perfil tecnico en un entorno academico profundo.
            </p>
            <Button asChild size="lg" className="bg-terracotta text-white hover:bg-terracotta-hover gap-2 shadow-lg transition-all hover:-translate-y-0.5 active:translate-y-0 active:scale-[0.98] px-8 h-12">
              <Link to="/register">
                Prueba gratis ahora
                <ArrowRight className="h-4 w-4" />
              </Link>
            </Button>
          </div>

          <div
            className="hidden lg:block relative group"
            style={{
              opacity: entered ? 1 : 0,
              transform: entered ? "translateY(0)" : "translateY(30px)",
              transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1) 150ms",
            }}
          >
            <div className="rounded-xl border border-cream-border bg-ivory shadow-xl ring-1 ring-black/5 overflow-hidden">
              <div className="flex items-center justify-between border-b border-cream-border px-4 py-3 bg-[#f0eee4]">
                <div className="flex items-center gap-2">
                  {slides[selectedIndex].icon}
                  <span className="ml-2 font-mono text-xs text-warm-gray font-medium">
                    {slides[selectedIndex].filename}
                  </span>
                </div>
                <div className="flex gap-1.5">
                  {slides.map((_, i) => (
                    <button
                      key={i}
                      onClick={() => emblaApi?.scrollTo(i)}
                      className={`w-1.5 h-1.5 rounded-full transition-colors ${
                        i === selectedIndex ? "bg-terracotta" : "bg-warm-gray/30"
                      }`}
                    />
                  ))}
                </div>
              </div>
              
              <div className="embla" ref={emblaRef}>
                <div className="embla__container flex h-full">
                  {slides.map((slide, index) => (
                    <div key={index} className={`embla__slide flex-[0_0_100%] min-w-0 ${slide.isFullBleed ? "p-0" : "p-8"}`}>
                      <div className="min-h-[300px] h-full">
                        {slide.content}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            
            {/* Type badge floating */}
            <div className="absolute -bottom-4 -right-4 bg-terracotta text-white text-[10px] font-bold tracking-widest uppercase px-3 py-1.5 rounded shadow-lg transform rotate-2">
              {slides[selectedIndex].title}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default HeroSection;
