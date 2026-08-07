import { useState } from "react";

type SkillPoint = {
  label: string;
  value: number;
  /** Optional context line shown under the percentage in the tooltip */
  detail?: string;
};

type SkillHexagonProps = {
  points: SkillPoint[];
};

const SIZE = 260;
const CENTER = SIZE / 2;
const MAX_RADIUS = 92;
const AXES = 6;

const polarToCartesian = (angle: number, radius: number) => ({
  x: CENTER + Math.cos(angle) * radius,
  y: CENTER + Math.sin(angle) * radius,
});

const SkillHexagon = ({ points }: SkillHexagonProps) => {
  const [hovered, setHovered] = useState<{ label: string; value: number; detail?: string; x: number; y: number } | null>(null);

  const normalized = Array.from({ length: AXES }).map((_, index) => {
    const source = points[index] || { label: `Habilidad ${index + 1}`, value: 0 };
    return {
      label: source.label,
      value: Math.max(0, Math.min(100, source.value)),
      detail: source.detail,
    };
  });

  const levels = [0.2, 0.4, 0.6, 0.8, 1];

  const polygonPath = normalized
    .map((item, index) => {
      const angle = (Math.PI * 2 * index) / AXES - Math.PI / 2;
      const radius = (item.value / 100) * MAX_RADIUS;
      const point = polarToCartesian(angle, radius);
      return `${point.x},${point.y}`;
    })
    .join(" ");

  return (
    <div className="rounded-lg border border-border/60 bg-background/50 p-3" onMouseLeave={() => setHovered(null)}>
      <div className="relative">
        <svg viewBox={`0 0 ${SIZE} ${SIZE}`} className="h-[260px] w-full" data-testid="skill-hexagon">
          {levels.map((level) => {
            const ring = normalized
              .map((_, index) => {
                const angle = (Math.PI * 2 * index) / AXES - Math.PI / 2;
                const point = polarToCartesian(angle, MAX_RADIUS * level);
                return `${point.x},${point.y}`;
              })
              .join(" ");

            return (
              <polygon
                key={`ring-${level}`}
                points={ring}
                fill="none"
                stroke="hsl(var(--border))"
                strokeWidth="1"
                opacity={0.6}
              />
            );
          })}

          {normalized.map((item, index) => {
            const angle = (Math.PI * 2 * index) / AXES - Math.PI / 2;
            const end = polarToCartesian(angle, MAX_RADIUS);
            const labelPos = polarToCartesian(angle, MAX_RADIUS + 22);
            const mid = polarToCartesian(angle, MAX_RADIUS * 0.55);
            return (
              <g key={`axis-${item.label}`}>
                <line x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} stroke="hsl(var(--border))" strokeWidth="1" />
                {/* Wider invisible line for easier hover */}
                <line
                  x1={CENTER} y1={CENTER} x2={end.x} y2={end.y}
                  stroke="transparent" strokeWidth="18"
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered({ label: item.label, value: item.value, detail: item.detail, x: mid.x, y: mid.y })}
                />
                <text
                  x={labelPos.x}
                  y={labelPos.y}
                  fill="hsl(var(--muted-foreground))"
                  fontSize="10"
                  textAnchor="middle"
                  dominantBaseline="middle"
                  className="cursor-pointer"
                  onMouseEnter={() => setHovered({ label: item.label, value: item.value, detail: item.detail, x: labelPos.x, y: labelPos.y - 14 })}
                >
                  {item.label}
                </text>
              </g>
            );
          })}

          <polygon points={polygonPath} fill="hsl(var(--primary))" fillOpacity="0.28" stroke="hsl(var(--primary))" strokeWidth="2" />

          {normalized.map((item, index) => {
            const angle = (Math.PI * 2 * index) / AXES - Math.PI / 2;
            const radius = (item.value / 100) * MAX_RADIUS;
            const point = polarToCartesian(angle, radius);
            return (
              <circle
                key={`dot-${item.label}`}
                cx={point.x}
                cy={point.y}
                r="4"
                fill="hsl(var(--primary))"
                className="cursor-pointer transition-all origin-center hover:scale-[1.35] stroke-background stroke-[1.5]"
                style={{ transformOrigin: `${point.x}px ${point.y}px` }}
                onMouseEnter={() => setHovered({ label: item.label, value: item.value, detail: item.detail, x: point.x, y: point.y })}
              />
            );
          })}
        </svg>

        {hovered && (
          <div
            className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-md border border-primary/30 bg-popover px-2.5 py-1.5 text-xs shadow-md"
            style={{ left: `${hovered.x}px`, top: `${hovered.y - 8}px` }}
          >
            <p className="font-semibold text-foreground">{hovered.label}: {hovered.value}%</p>
            {hovered.detail && (
              <p className="mt-0.5 text-muted-foreground">{hovered.detail}</p>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

export default SkillHexagon;
