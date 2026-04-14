import type { LucideIcon } from "lucide-react";
import {
  BadgeCheck,
  Crown,
  Cpu,
  Flame,
  Frame,
  GraduationCap,
  ScanFace,
  ShieldAlert,
  Sparkles,
  Terminal,
  Trophy,
} from "lucide-react";

export type CosmeticKind = "icon" | "frame" | "badge";

type CosmeticVisual = {
  id: string;
  name: string;
  icon: LucideIcon;
  surfaceClass: string;
  iconClass: string;
  ringClass: string;
};

const fallbackByKind: Record<CosmeticKind, CosmeticVisual> = {
  icon: {
    id: "icon-default-terminal",
    name: "Cursor Terminal",
    icon: Terminal,
    surfaceClass: "bg-gradient-to-br from-slate-400/30 via-slate-300/15 to-background/60",
    iconClass: "text-slate-100",
    ringClass: "border-slate-300/40",
  },
  frame: {
    id: "frame-neon-grid",
    name: "Frame Neon Grid",
    icon: Frame,
    surfaceClass: "bg-gradient-to-br from-cyan-400/30 via-cyan-300/15 to-background/60",
    iconClass: "text-cyan-100",
    ringClass: "border-cyan-300/70",
  },
  badge: {
    id: "badge-bootcamp",
    name: "Bootcamp Core",
    icon: BadgeCheck,
    surfaceClass: "bg-gradient-to-br from-emerald-400/30 via-emerald-300/15 to-background/60",
    iconClass: "text-emerald-100",
    ringClass: "border-emerald-300/70",
  },
};

const visualsByID: Record<string, CosmeticVisual> = {
  "icon-default-terminal": fallbackByKind.icon,
  "icon-stack-rider": {
    id: "icon-stack-rider",
    name: "Stack Rider",
    icon: Cpu,
    surfaceClass: "bg-gradient-to-br from-sky-400/35 via-blue-300/15 to-background/60",
    iconClass: "text-sky-100",
    ringClass: "border-sky-300/70",
  },
  "icon-quantum-scan": {
    id: "icon-quantum-scan",
    name: "Quantum Scan",
    icon: ScanFace,
    surfaceClass: "bg-gradient-to-br from-violet-400/35 via-indigo-300/15 to-background/60",
    iconClass: "text-violet-100",
    ringClass: "border-violet-300/70",
  },
  "icon-arc-crown": {
    id: "icon-arc-crown",
    name: "Arc Crown",
    icon: Crown,
    surfaceClass: "bg-gradient-to-br from-amber-400/35 via-yellow-300/20 to-background/60",
    iconClass: "text-amber-100",
    ringClass: "border-amber-300/70",
  },
  "frame-neon-grid": fallbackByKind.frame,
  "frame-carbon": {
    id: "frame-carbon",
    name: "Carbon Shell",
    icon: ShieldAlert,
    surfaceClass: "bg-gradient-to-br from-zinc-300/35 via-slate-300/15 to-background/60",
    iconClass: "text-zinc-100",
    ringClass: "border-zinc-300/75",
  },
  "frame-solar-ring": {
    id: "frame-solar-ring",
    name: "Solar Ring",
    icon: Sparkles,
    surfaceClass: "bg-gradient-to-br from-amber-300/40 via-orange-300/20 to-background/60",
    iconClass: "text-orange-100",
    ringClass: "border-orange-300/80",
  },
  "badge-bootcamp": fallbackByKind.badge,
  "badge-seven-day": {
    id: "badge-seven-day",
    name: "Racha 7D",
    icon: Flame,
    surfaceClass: "bg-gradient-to-br from-rose-400/35 via-orange-300/20 to-background/60",
    iconClass: "text-rose-100",
    ringClass: "border-rose-300/75",
  },
  "badge-mentor-sigil": {
    id: "badge-mentor-sigil",
    name: "Mentor Sigil",
    icon: GraduationCap,
    surfaceClass: "bg-gradient-to-br from-cyan-300/35 via-teal-300/20 to-background/60",
    iconClass: "text-teal-100",
    ringClass: "border-teal-300/75",
  },
  "badge-compiler-ace": {
    id: "badge-compiler-ace",
    name: "Compiler Ace",
    icon: Trophy,
    surfaceClass: "bg-gradient-to-br from-fuchsia-400/35 via-pink-300/20 to-background/60",
    iconClass: "text-fuchsia-100",
    ringClass: "border-fuchsia-300/80",
  },
};

const iconAvatarPresetByID: Record<string, number> = {
  "icon-default-terminal": 0,
  "icon-stack-rider": 6,
  "icon-quantum-scan": 8,
  "icon-arc-crown": 7,
};

export const getCosmeticVisual = (kind: CosmeticKind, itemID?: string): CosmeticVisual => {
  const candidate = itemID ? visualsByID[itemID] : undefined;
  if (candidate) {
    return candidate;
  }
  return fallbackByKind[kind];
};

export const getCosmeticLabel = (kind: CosmeticKind, itemID?: string) => {
  if (!itemID) {
    if (kind === "badge") {
      return "Sin badges equipadas";
    }
    if (kind === "frame") {
      return "Sin frame";
    }
    if (kind === "icon") {
      return "Foto base";
    }
  }
  return getCosmeticVisual(kind, itemID).name;
};

export const getIconAvatarPreset = (itemID?: string) => {
  if (!itemID) {
    return undefined;
  }
  return iconAvatarPresetByID[itemID];
};
