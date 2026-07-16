import { useScrollReveal } from "@/hooks/use-scroll-reveal";
import { useState, useEffect } from "react";
import { Play, Pause } from "lucide-react";

interface PlatformVideoProps {
  src: string;
  className?: string;
}

const PlatformVideo = ({ src, className = "" }: PlatformVideoProps) => {
  const { ref, isVisible } = useScrollReveal({ threshold: 0.1 });
  const [isPlaying, setIsPlaying] = useState(true);
  const [reducedMotion, setReducedMotion] = useState(false);

  useEffect(() => {
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setReducedMotion(mq.matches);
    const handler = (e: MediaQueryListEvent) => setReducedMotion(e.matches);
    mq.addEventListener("change", handler);
    return () => mq.removeEventListener("change", handler);
  }, []);

  const togglePlay = () => {
    const video = ref.current?.querySelector("video");
    if (!video) return;
    if (video.paused) {
      video.play();
      setIsPlaying(true);
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  return (
    <div
      ref={ref}
      className={`group relative overflow-hidden rounded-xl border border-cream-border bg-black/5 shadow-lg transition-all ${className}`}
      style={{
        opacity: isVisible ? 1 : 0,
        transform: isVisible ? "translateY(0)" : "translateY(16px)",
        transition: "all 700ms cubic-bezier(0.16, 1, 0.3, 1)",
      }}
    >
      <div className="aspect-video w-full">
        {reducedMotion ? (
          <div className="flex h-full w-full items-center justify-center bg-[#1a1814]">
            <div className="text-center">
              <div className="mb-3">
                <svg
                  width="48"
                  height="48"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#c96442"
                  strokeWidth="2"
                  className="mx-auto"
                >
                  <path d="M12 2a7.5 7.5 0 0 0-7.5 7.5v11.8l2.2-1.8 2.8 2.2 3-2.2 3 2.2 2.8-2.2 2.2 1.8V9.5A7.5 7.5 0 0 0 12 2z" />
                </svg>
              </div>
              <p className="text-sm text-muted-foreground">
                Video de la plataforma disponible
              </p>
            </div>
          </div>
        ) : (
          <video
            src={src}
            autoPlay
            muted
            loop
            playsInline
            preload="metadata"
            className="h-full w-full object-cover"
          />
        )}
      </div>

      {/* Play/Pause overlay */}
      {!reducedMotion && (
        <button
          onClick={togglePlay}
          className="absolute bottom-4 right-4 flex h-9 w-9 items-center justify-center rounded-full bg-background/80 text-foreground opacity-0 backdrop-blur-sm transition-all hover:bg-background hover:scale-105 group-hover:opacity-100"
          aria-label={isPlaying ? "Pausar video" : "Reproducir video"}
        >
          {isPlaying ? (
            <Pause className="h-4 w-4" />
          ) : (
            <Play className="h-4 w-4" />
          )}
        </button>
      )}
    </div>
  );
};

export default PlatformVideo;
