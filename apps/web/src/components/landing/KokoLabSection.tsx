import { useEffect, useRef } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useReducedMotion } from "motion/react";

gsap.registerPlugin(ScrollTrigger);

const KokoLabSection = () => {
  const sectionRef = useRef<HTMLElement>(null);
  const reduceMotion = useReducedMotion();

  useEffect(() => {
    if (reduceMotion || !sectionRef.current) return;

    const mediaQuery = window.matchMedia("(min-width: 768px)");
    if (!mediaQuery.matches) return;

    const context = gsap.context(() => {
      const screenshot = sectionRef.current?.querySelector<HTMLElement>("[data-lab-screenshot]");
      const copy = sectionRef.current?.querySelector<HTMLElement>("[data-lab-copy]");
      if (!screenshot || !copy) return;

      gsap.fromTo(
        screenshot,
        { yPercent: 28, scale: 0.86, opacity: 0.2 },
        {
          yPercent: -7,
          scale: 1,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top bottom",
            end: "bottom bottom",
            scrub: 0.75,
          },
        },
      );

      gsap.fromTo(
        copy,
        { y: 48, opacity: 0 },
        {
          y: 0,
          opacity: 1,
          ease: "none",
          scrollTrigger: {
            trigger: sectionRef.current,
            start: "top 70%",
            end: "top 25%",
            scrub: 0.75,
          },
        },
      );
    }, sectionRef);

    return () => context.revert();
  }, [reduceMotion]);

  return (
    <section
      ref={sectionRef}
      className="relative min-h-[100dvh] overflow-clip bg-[#0a0a0b] text-white md:min-h-[205dvh]"
    >
      <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_70%_42%,rgba(143,67,203,0.22),transparent_32%),radial-gradient(circle_at_14%_78%,rgba(75,41,112,0.25),transparent_28%)]" />
      <div className="pointer-events-none absolute inset-0 opacity-50 [background-image:linear-gradient(rgba(255,255,255,0.025)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.025)_1px,transparent_1px)] [background-size:42px_42px]" />

      <div className="relative mx-auto flex min-h-[100dvh] max-w-[1440px] items-center px-5 py-20 md:sticky md:top-0 md:px-10">
        <div className="grid w-full items-center gap-12 lg:grid-cols-[minmax(260px,0.68fr)_minmax(0,1.65fr)] lg:gap-16">
          <div data-lab-copy className="max-w-md">
            <p className="mb-5 text-sm font-semibold uppercase tracking-[0.18em] text-[#d4abff]">Koko Lab</p>
            <h2 className="font-serif text-4xl font-bold leading-[1.04] tracking-tight text-white md:text-5xl lg:text-6xl">
              Practica con parciales reales.
            </h2>
            <p className="mt-6 text-base leading-relaxed text-white/68 md:text-lg">
              Lee el enunciado, escribe tu solución y ejecútala desde el navegador. Recibe el resultado de cada intento sin salir de Koko.
            </p>
            <Link
              to="/lab"
              className="mt-8 inline-flex items-center gap-2 text-sm font-semibold text-white transition-colors hover:text-[#d4abff] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#d4abff] focus-visible:ring-offset-4 focus-visible:ring-offset-[#0a0a0b]"
            >
              Explorar Koko Lab <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </Link>
          </div>

          <figure data-lab-screenshot className="relative origin-center will-change-transform">
            <div className="absolute -inset-5 -z-10 rounded-[2rem] bg-[#8f43cb]/20 blur-3xl" />
            <img
              src="/images/koko-lab-workspace.svg"
              alt="Parcial real de Koko Lab: Propagación de Deep-Fakes en Redes Sociales, con archivo dat.in, editor de C y validación en terminal."
              className="h-auto w-full rounded-xl border border-white/15 bg-[#1e1e1e] shadow-[0_35px_100px_rgba(0,0,0,0.5)]"
              width="1600"
              height="1000"
              loading="lazy"
            />
          </figure>
        </div>
      </div>
    </section>
  );
};

export default KokoLabSection;
