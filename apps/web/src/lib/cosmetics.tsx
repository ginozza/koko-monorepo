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
    surfaceClass: "bg-gradient-to-br from-slate-500/40 via-slate-400/20 to-background/40",
    iconClass: "text-slate-600 dark:text-slate-300",
    ringClass: "border-slate-400/50",
  },
  frame: {
    id: "frame-neon-grid",
    name: "Frame Neon Grid",
    icon: Frame,
    surfaceClass: "bg-gradient-to-br from-cyan-500/40 via-cyan-400/20 to-background/40",
    iconClass: "text-cyan-600 dark:text-cyan-300",
    ringClass: "border-cyan-400/80",
  },
  badge: {
    id: "badge-bootcamp",
    name: "Bootcamp Core",
    icon: BadgeCheck,
    surfaceClass: "bg-gradient-to-br from-emerald-500/40 via-emerald-400/20 to-background/40",
    iconClass: "text-emerald-600 dark:text-emerald-300",
    ringClass: "border-emerald-400/80",
  },
};

const visualsByID: Record<string, CosmeticVisual> = {
  "icon-default-terminal": fallbackByKind.icon,
  "icon-stack-rider": {
    id: "icon-stack-rider",
    name: "Stack Rider",
    icon: Cpu,
    surfaceClass: "bg-gradient-to-br from-sky-500/45 via-blue-400/25 to-background/40",
    iconClass: "text-sky-600 dark:text-sky-300",
    ringClass: "border-sky-400/80",
  },
  "icon-quantum-scan": {
    id: "icon-quantum-scan",
    name: "Quantum Scan",
    icon: ScanFace,
    surfaceClass: "bg-gradient-to-br from-violet-500/45 via-indigo-400/25 to-background/40",
    iconClass: "text-violet-600 dark:text-violet-300",
    ringClass: "border-violet-400/80",
  },
  "icon-arc-crown": {
    id: "icon-arc-crown",
    name: "Arc Crown",
    icon: Crown,
    surfaceClass: "bg-gradient-to-br from-amber-500/45 via-yellow-400/25 to-background/40",
    iconClass: "text-amber-600 dark:text-amber-300",
    ringClass: "border-amber-400/80",
  },
  "frame-neon-grid": fallbackByKind.frame,
  "frame-carbon": {
    id: "frame-carbon",
    name: "Carbon Shell",
    icon: ShieldAlert,
    surfaceClass: "bg-gradient-to-br from-zinc-400/45 via-slate-400/25 to-background/40",
    iconClass: "text-zinc-600 dark:text-zinc-300",
    ringClass: "border-zinc-400/80",
  },
  "frame-solar-ring": {
    id: "frame-solar-ring",
    name: "Solar Ring",
    icon: Sparkles,
    surfaceClass: "bg-gradient-to-br from-orange-500/45 via-orange-400/25 to-background/40",
    iconClass: "text-orange-600 dark:text-orange-300",
    ringClass: "border-orange-400/80",
  },
  "badge-bootcamp": fallbackByKind.badge,
  "badge-seven-day": {
    id: "badge-seven-day",
    name: "Racha 7D",
    icon: Flame,
    surfaceClass: "bg-gradient-to-br from-rose-500/45 via-orange-400/25 to-background/40",
    iconClass: "text-rose-600 dark:text-rose-300",
    ringClass: "border-rose-400/80",
  },
  "badge-mentor-sigil": {
    id: "badge-mentor-sigil",
    name: "Mentor Sigil",
    icon: GraduationCap,
    surfaceClass: "bg-gradient-to-br from-cyan-400/45 via-teal-400/25 to-background/40",
    iconClass: "text-teal-600 dark:text-teal-300",
    ringClass: "border-teal-400/80",
  },
  "badge-compiler-ace": {
    id: "badge-compiler-ace",
    name: "Compiler Ace",
    icon: Trophy,
    surfaceClass: "bg-gradient-to-br from-fuchsia-500/45 via-pink-400/25 to-background/40",
    iconClass: "text-fuchsia-600 dark:text-fuchsia-300",
    ringClass: "border-fuchsia-400/80",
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

// ---------------------------------------------------------------------------
// Shop catalog – single source of truth for the storefront.
// The backend keeps a mirror in shop_items for purchase‐validation only.
// ---------------------------------------------------------------------------

export type ShopCatalogItem = {
  id: string;
  kind: CosmeticKind;
  name: string;
  description: string;
  xpPrice: number;
  rarity: "base" | "common" | "rare" | "epic";
};

export const SHOP_CATALOG: ShopCatalogItem[] = [
  // ── Icons ─────────────────────────────────────────────────────────────
  {
    id: "icon-default-terminal",
    kind: "icon",
    name: "Cursor Terminal",
    description: "El ícono clásico de terminal. Simple, directo, funcional.",
    xpPrice: 0,
    rarity: "base",
  },
  {
    id: "icon-stack-rider",
    kind: "icon",
    name: "Stack Rider",
    description: "Para quienes dominan la pila de llamadas sin pestañear.",
    xpPrice: 150,
    rarity: "common",
  },
  {
    id: "icon-quantum-scan",
    kind: "icon",
    name: "Quantum Scan",
    description: "Escaneo profundo. Ideal para mentes analíticas.",
    xpPrice: 400,
    rarity: "rare",
  },
  {
    id: "icon-arc-crown",
    kind: "icon",
    name: "Arc Crown",
    description: "Corona de arco voltaico. Reservada para élite técnica.",
    xpPrice: 800,
    rarity: "epic",
  },
  // ── Frames ────────────────────────────────────────────────────────────
  {
    id: "frame-neon-grid",
    kind: "frame",
    name: "Neon Grid",
    description: "Marco con rejilla neón. Brilla en cualquier ranking.",
    xpPrice: 200,
    rarity: "common",
  },
  {
    id: "frame-carbon",
    kind: "frame",
    name: "Carbon Shell",
    description: "Fibra de carbono digital. Resistente y elegante.",
    xpPrice: 500,
    rarity: "rare",
  },
  {
    id: "frame-solar-ring",
    kind: "frame",
    name: "Solar Ring",
    description: "Anillo solar radiante. El marco más codiciado de la plataforma.",
    xpPrice: 1000,
    rarity: "epic",
  },
  // ── Badges ────────────────────────────────────────────────────────────
  {
    id: "badge-bootcamp",
    kind: "badge",
    name: "Bootcamp Core",
    description: "Completaste tu primer módulo. El viaje apenas comienza.",
    xpPrice: 100,
    rarity: "common",
  },
  {
    id: "badge-seven-day",
    kind: "badge",
    name: "Racha 7D",
    description: "Siete días consecutivos de práctica. Disciplina real.",
    xpPrice: 350,
    rarity: "rare",
  },
  {
    id: "badge-mentor-sigil",
    kind: "badge",
    name: "Mentor Sigil",
    description: "Sello de mentor. Reconocido por ayudar a otros estudiantes.",
    xpPrice: 500,
    rarity: "rare",
  },
  {
    id: "badge-compiler-ace",
    kind: "badge",
    name: "Compiler Ace",
    description: "As del compilador. Dominio absoluto de la cadena de compilación.",
    xpPrice: 750,
    rarity: "epic",
  },
];
