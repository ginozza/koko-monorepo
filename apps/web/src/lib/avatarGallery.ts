export type AvatarPreset = {
  bg: string;
  fg: string;
  seed: number;
};

export const avatarGallery: AvatarPreset[] = [
  { bg: "hsl(220,70%,15%)", fg: "hsl(220,70%,55%)", seed: 0 },
  { bg: "hsl(260,50%,15%)", fg: "hsl(260,50%,55%)", seed: 1 },
  { bg: "hsl(150,60%,12%)", fg: "hsl(150,60%,45%)", seed: 2 },
  { bg: "hsl(30,70%,15%)", fg: "hsl(30,70%,55%)", seed: 3 },
  { bg: "hsl(145,55%,14%)", fg: "hsl(145,55%,50%)", seed: 4 },
  { bg: "hsl(335,65%,16%)", fg: "hsl(335,65%,58%)", seed: 0 },
  { bg: "hsl(200,65%,14%)", fg: "hsl(200,70%,60%)", seed: 1 },
  { bg: "hsl(42,75%,16%)", fg: "hsl(42,82%,56%)", seed: 2 },
  { bg: "hsl(280,55%,16%)", fg: "hsl(280,70%,58%)", seed: 3 },
  { bg: "hsl(12,70%,17%)", fg: "hsl(12,80%,58%)", seed: 4 },
];

const shopIconPresetSet = new Set<number>([0, 6, 7, 8]);

export const shopIconAvatarPresetIDs = Array.from(shopIconPresetSet.values());

export const baseAvatarPresetIDs = avatarGallery
  .map((_, index) => index)
  .filter((index) => !shopIconPresetSet.has(index));

export const resolveAvatarPreset = (index?: number) => {
  const safeIndex = typeof index === "number" && Number.isFinite(index) ? Math.abs(index) : 0;
  return avatarGallery[safeIndex % avatarGallery.length];
};
