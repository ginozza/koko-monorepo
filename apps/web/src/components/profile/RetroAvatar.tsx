import { resolveAvatarPreset } from "@/lib/avatarGallery";

const avatarPatterns: number[][][] = [
  [[0, 1, 1, 1, 0], [1, 0, 1, 0, 1], [1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [0, 1, 0, 1, 0]],
  [[1, 1, 1, 1, 1], [1, 0, 0, 0, 1], [1, 0, 1, 0, 1], [1, 0, 0, 0, 1], [0, 1, 1, 1, 0]],
  [[0, 1, 0, 1, 0], [1, 1, 1, 1, 1], [1, 0, 1, 0, 1], [0, 1, 1, 1, 0], [0, 0, 1, 0, 0]],
  [[0, 0, 1, 0, 0], [0, 1, 1, 1, 0], [1, 0, 1, 0, 1], [1, 1, 0, 1, 1], [0, 1, 1, 1, 0]],
  [[1, 0, 1, 0, 1], [0, 1, 0, 1, 0], [1, 1, 1, 1, 1], [0, 1, 0, 1, 0], [1, 0, 0, 0, 1]],
];

type RetroAvatarProps = {
  avatarPreset?: number;
  className?: string;
};

const RetroAvatar = ({ avatarPreset = 0, className = "h-12 w-12" }: RetroAvatarProps) => {
  const preset = resolveAvatarPreset(avatarPreset);
  const pattern = avatarPatterns[preset.seed % avatarPatterns.length];

  return (
    <svg viewBox="0 0 5 5" className={`${className} rounded`} style={{ imageRendering: "pixelated" }}>
      <rect width="5" height="5" fill={preset.bg} />
      {pattern.map((row, y) =>
        row.map((cell, x) =>
          cell ? <rect key={`${x}-${y}`} x={x} y={y} width="1" height="1" fill={preset.fg} /> : null,
        ),
      )}
    </svg>
  );
};

export default RetroAvatar;
