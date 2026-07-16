import { useState, useEffect, useCallback, useRef } from "react";
import { ChevronLeft, ChevronRight, Pause, Play } from "lucide-react";
import { cn } from "@/lib/utils";

interface CoverflowImage {
  src: string;
  alt: string;
  label: string;
}

interface CoverflowProps {
  images: CoverflowImage[];
  className?: string;
}

const AUTO_ADVANCE_MS = 4000;

function cardTransform(offset: number) {
  const abs = Math.abs(offset);
  const sign = Math.sign(offset);
  return {
    rotateY: sign * abs * 40,
    translateX: sign * abs * 170,
    translateZ: -abs * 140,
    scale: Math.max(0.58, 1 - abs * 0.15),
  };
}

const Coverflow = ({ images, className = "" }: CoverflowProps) => {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const touchStart = useRef<number | null>(null);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const prev = useCallback(() => {
    setActive((a) => (a - 1 + images.length) % images.length);
  }, [images.length]);

  const next = useCallback(() => {
    setActive((a) => (a + 1) % images.length);
  }, [images.length]);

  useEffect(() => {
    if (paused) return;
    const timer = setInterval(next, AUTO_ADVANCE_MS);
    return () => clearInterval(timer);
  }, [next, paused]);

  if (reducedMotion) {
    return (
      <div className={cn("grid gap-4 sm:grid-cols-2 lg:grid-cols-4", className)}>
        {images.map((img, i) => (
          <div
            key={img.src}
            className="overflow-hidden rounded-lg border border-cream-border bg-white shadow-md"
          >
            <div className="aspect-[16/10]">
              <img
                src={`/images/screenshots/${img.src}`}
                alt={img.alt}
                loading={i < 4 ? "eager" : "lazy"}
                className="h-full w-full object-cover object-top"
              />
            </div>
            <p className="px-3 py-2 text-center text-sm text-warm-gray">{img.label}</p>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className={cn("relative select-none", className)}>
      {/* 3D stage */}
      <div
        className="relative mx-auto flex items-center justify-center overflow-hidden"
        style={{
          height: "420px",
          perspective: "1100px",
          perspectiveOrigin: "50% 45%",
        }}
        onTouchStart={(e) => {
          touchStart.current = e.touches[0].clientX;
        }}
        onTouchEnd={(e) => {
          if (touchStart.current === null) return;
          const diff = e.changedTouches[0].clientX - touchStart.current;
          if (diff > 50) prev();
          else if (diff < -50) next();
          touchStart.current = null;
        }}
      >
        {images.map((img, i) => {
          const offset = i - active;
          const { rotateY, translateX, translateZ, scale } = cardTransform(offset);
          const absOff = Math.abs(offset);
          const opacity = absOff > 3 ? 0 : Math.max(0.15, 1 - absOff * 0.25);
          const zIndex = images.length - absOff;
          const isActive = i === active;

          return (
            <button
              key={img.src}
              onClick={() => setActive(i)}
              aria-label={`Ver ${img.label}`}
              aria-current={isActive ? "true" : undefined}
              className={cn(
                "absolute w-[70%] max-w-[560px] flex-shrink-0 cursor-pointer outline-none transition-all duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
                isActive
                  ? "shadow-2xl shadow-black/25"
                  : "shadow-lg shadow-black/10 hover:brightness-110"
              )}
              style={{
                transform: `rotateY(${rotateY}deg) translateX(${translateX}px) translateZ(${translateZ}px) scale(${scale})`,
                zIndex,
                opacity,
                transformStyle: "preserve-3d",
              }}
            >
              <div className="aspect-[16/10] overflow-hidden rounded-xl border border-white/15 bg-[#1a1814]">
                <img
                  src={`/images/screenshots/${img.src}`}
                  alt={img.alt}
                  loading="lazy"
                  className="h-full w-full object-cover object-top"
                  draggable={false}
                />
              </div>
              <p
                className={cn(
                  "mt-1.5 text-center text-sm font-medium transition-all duration-500",
                  isActive ? "text-foreground opacity-100" : "text-warm-gray opacity-70"
                )}
              >
                {img.label}
              </p>
            </button>
          );
        })}

        {/* Nav arrows */}
        <button
          onClick={(e) => { e.stopPropagation(); prev(); }}
          className="absolute left-2 top-1/2 z-50 flex h-10 w-10 -translate-y-6 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md backdrop-blur-sm transition-all hover:bg-white hover:scale-110"
          aria-label="Anterior"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <button
          onClick={(e) => { e.stopPropagation(); next(); }}
          className="absolute right-2 top-1/2 z-50 flex h-10 w-10 -translate-y-6 items-center justify-center rounded-full bg-white/90 text-foreground shadow-md backdrop-blur-sm transition-all hover:bg-white hover:scale-110"
          aria-label="Siguiente"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>

      {/* Controls */}
      <div className="mt-2 flex items-center justify-center gap-4">
        <div className="flex items-center gap-1.5">
          {images.map((_, i) => (
            <button
              key={i}
              onClick={() => setActive(i)}
              aria-label={`Ir a diapositiva ${i + 1}`}
              className={cn(
                "h-2 rounded-full transition-all duration-500",
                i === active
                  ? "w-7 bg-terracotta"
                  : "w-2 bg-[#d4cfc4] hover:bg-warm-gray"
              )}
            />
          ))}
        </div>
        <button
          onClick={() => setPaused((p) => !p)}
          className="flex h-7 w-7 items-center justify-center rounded-full text-warm-gray transition-colors hover:text-foreground"
          aria-label={paused ? "Reanudar" : "Pausar"}
        >
          {paused ? <Play className="h-3.5 w-3.5" /> : <Pause className="h-3.5 w-3.5" />}
        </button>
      </div>
    </div>
  );
};

export default Coverflow;
