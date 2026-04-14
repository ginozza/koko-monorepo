type SkillPoint = {
  label: string;
  value: number;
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
  const normalized = Array.from({ length: AXES }).map((_, index) => {
    const source = points[index] || { label: `Habilidad ${index + 1}`, value: 0 };
    return {
      label: source.label,
      value: Math.max(0, Math.min(100, source.value)),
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
    <div className="rounded-lg border border-border/60 bg-background/50 p-3">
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
          return (
            <g key={`axis-${item.label}`}>
              <line x1={CENTER} y1={CENTER} x2={end.x} y2={end.y} stroke="hsl(var(--border))" strokeWidth="1" />
              <text
                x={labelPos.x}
                y={labelPos.y}
                fill="hsl(var(--muted-foreground))"
                fontSize="10"
                textAnchor="middle"
                dominantBaseline="middle"
              >
                {item.label}
              </text>
            </g>
          );
        })}

        <polygon points={polygonPath} fill="hsl(var(--primary))" fillOpacity="0.28" stroke="hsl(var(--primary))" strokeWidth="2" />
      </svg>
    </div>
  );
};

export default SkillHexagon;
