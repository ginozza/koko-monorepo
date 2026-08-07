import { ElementType, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { playSound } from "@/lib/sound";
import { csrfHeaders } from "@/lib/csrf";
import {
  BookOpen,
  Code,
  Cpu,
  Flame,
  Gem,
  GraduationCap,
  ScanFace,
  Send,
  ShoppingBag,
  Sparkles,
  Star,
  TrendingUp,
  Trophy,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { CosmeticKind, getCosmeticLabel, getCosmeticVisual, SHOP_CATALOG } from "@/lib/cosmetics";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

const API_URL = "/api";

type SessionUser = {
  id: string;
  username: string;
  avatarPreset?: number;
  achievements?: string[];
};

type ShopItem = {
  id: string;
  kind: "icon" | "frame" | "badge";
  name: string;
  description: string;
  xpPrice: number;
  rarity: "base" | "common" | "rare" | "epic";
  preview: string;
};

type ShopState = {
  xp: number;
  items: ShopItem[];
  unlockedItems: string[];
  equipped: {
    icon: string;
    frame: string;
    badge: string;
    badges: string[];
  };
};

// ---------------------------------------------------------------------------
// Milestone catalog (mirrors domain/models.go — IDs must never change)
// ---------------------------------------------------------------------------
type MilestoneEntry = {
  id: string;
  label: string;
  description: string;
  icon: ElementType;
  xpReward: number;
};

const MILESTONE_CATALOG: MilestoneEntry[] = [
  { id: "milestone_first_submission", label: "Primer envío",      description: "Enviaste tu primera solución de código.",                         icon: Code,          xpReward: 25  },
  { id: "milestone_first_perfect",    label: "Solución perfecta", description: "Obtuviste 100% en un ejercicio de código.",                       icon: Star,          xpReward: 50  },
  { id: "milestone_first_theory",     label: "Primer examen",     description: "Completaste tu primera actividad teórica (MCQ, examen u otro).",  icon: BookOpen,      xpReward: 25  },
  { id: "milestone_first_course",     label: "Curso completado",  description: "Terminaste tu primer curso guiado.",                              icon: GraduationCap, xpReward: 100 },
  { id: "milestone_3_courses",        label: "Trilogía",          description: "Completaste 3 cursos guiados.",                                   icon: Trophy,        xpReward: 200 },
  { id: "milestone_streak_7",         label: "Racha de 7 días",   description: "Mantuviste actividad durante 7 días consecutivos.",               icon: Flame,         xpReward: 75  },
  { id: "milestone_streak_30",        label: "Racha de 30 días",  description: "Mantuviste actividad durante 30 días consecutivos.",              icon: Zap,           xpReward: 300 },
  { id: "milestone_level_5",          label: "Nivel 5",           description: "Alcanzaste el nivel 5.",                                          icon: TrendingUp,    xpReward: 50  },
  { id: "milestone_level_10",         label: "Nivel 10",          description: "Alcanzaste el nivel 10.",                                         icon: TrendingUp,    xpReward: 100 },
  { id: "milestone_level_25",         label: "Nivel 25",          description: "Alcanzaste el nivel 25.",                                         icon: TrendingUp,    xpReward: 250 },
  { id: "milestone_10_submissions",   label: "10 envíos",         description: "Realizaste 10 envíos de ejercicios.",                             icon: Send,          xpReward: 50  },
  { id: "milestone_50_submissions",   label: "50 envíos",         description: "Realizaste 50 envíos de ejercicios.",                             icon: Send,          xpReward: 150 },
];

const rarityTone: Record<ShopItem["rarity"], string> = {
  base: "from-slate-300/30 via-slate-200/15 to-background/40 dark:from-slate-600/30 dark:via-slate-500/15",
  common: "from-cyan-400/35 via-cyan-200/15 to-background/40 dark:from-cyan-600/30 dark:via-cyan-500/15",
  rare: "from-violet-400/35 via-violet-200/15 to-background/40 dark:from-violet-600/30 dark:via-violet-500/15",
  epic: "from-amber-400/40 via-amber-200/20 to-background/40 dark:from-amber-600/35 dark:via-amber-500/20",
};

const CosmeticToken = ({ kind, itemID, size = "md" }: { kind: CosmeticKind; itemID?: string; size?: "sm" | "md" | "lg" }) => {
  const visual = getCosmeticVisual(kind, itemID);
  const Icon = visual.icon;
  const sizeClass = size === "sm" ? "h-8 w-8" : size === "lg" ? "h-14 w-14" : "h-10 w-10";
  const iconSize = size === "sm" ? "h-4 w-4" : size === "lg" ? "h-7 w-7" : "h-5 w-5";

  return (
    <span className={`inline-flex items-center justify-center rounded-2xl border ${visual.ringClass} ${visual.surfaceClass} ${sizeClass}`}>
      <Icon className={`${iconSize} ${visual.iconClass}`} />
    </span>
  );
};

const Shop = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [state, setState] = useState<ShopState | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionByItem, setActionByItem] = useState<Record<string, boolean>>({});
  const [feedbackModal, setFeedbackModal] = useState({
    open: false,
    title: "",
    description: "",
  });

  const openFeedbackModal = (title: string, description: string) => {
    setFeedbackModal({
      open: true,
      title,
      description,
    });
  };

  useEffect(() => {
    const loadData = async () => {
      try {
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!meResponse.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const mePayload = (await meResponse.json()) as SessionUser;
        setUser(mePayload);

        const shopResponse = await fetch(`${API_URL}/shop/me`, {
          method: "GET",
          credentials: "include",
        });

        if (shopResponse.ok) {
          const shopPayload = (await shopResponse.json()) as ShopState;
          setState(shopPayload);
        }
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [navigate]);

  const grouped = useMemo(() => {
    const items = SHOP_CATALOG;
    return {
      icon: items.filter((item) => item.kind === "icon"),
      frame: items.filter((item) => item.kind === "frame"),
      badge: items.filter((item) => item.kind === "badge"),
    };
  }, []);

  const hasUnlocked = (itemID: string) => Boolean((state?.unlockedItems || []).includes(itemID));

  const onUnlock = async (itemID: string) => {
    const currentState = state;
    if (!currentState) {
      openFeedbackModal("Tienda no disponible", "No pudimos cargar la tienda en este momento.");
      return;
    }

    if (hasUnlocked(itemID)) {
      openFeedbackModal("Ítem ya desbloqueado", "Este cosmético ya está disponible en tu perfil.");
      return;
    }

    const selectedItem = SHOP_CATALOG.find((item) => item.id === itemID);
    if (!selectedItem) {
      openFeedbackModal("Ítem no encontrado", "No pudimos identificar el cosmético seleccionado.");
      return;
    }

    const missingXP = Math.max(0, selectedItem.xpPrice - currentState.xp);
    if (missingXP > 0) {
      openFeedbackModal("XP insuficiente", `Te faltan ${missingXP} XP para comprar ${selectedItem.name}.`);
      return;
    }

    setActionByItem((current) => ({ ...current, [itemID]: true }));

    try {
      const response = await fetch(`${API_URL}/shop/unlock`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...csrfHeaders(),
        },
        body: JSON.stringify({ itemId: itemID }),
      });

      if (!response.ok) {
        const failure = (await response.json().catch(() => ({ error: "No fue posible desbloquear." }))) as {
          error?: string;
        };
        openFeedbackModal("Compra no completada", failure.error || "No fue posible desbloquear.");
        return;
      }

      const payload = (await response.json()) as ShopState;
      setState(payload);
      playSound("sparkle");
      openFeedbackModal("Compra exitosa", `Desbloqueaste ${selectedItem.name} correctamente.`);
    } catch {
      openFeedbackModal("Error de conexión", "No fue posible conectar con la tienda.");
    } finally {
      setActionByItem((current) => ({ ...current, [itemID]: false }));
    }
  };

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <section className="bn-hero-block mb-8 grid gap-7 lg:grid-cols-[1.4fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <ShoppingBag className="h-3.5 w-3.5" /> Tienda
            </p>
            <h1 className="text-3xl font-bold leading-tight md:text-5xl">Desbloquea estilo para tu perfil</h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground md:text-base">
              Convierte XP en marcos, badges e íconos para personalizar tu presencia en rankings, comunidad y perfil.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/rankings">Ver rankings</Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/profile">Ir al perfil</Link>
              </Button>
            </div>
          </div>

          <div className="rounded-2xl border border-border/35 bg-background/45 p-5">
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Balance actual</p>
            <p className="mt-2 text-4xl font-bold text-primary">{state?.xp || 0} XP</p>
            <p className="mt-3 text-xs text-muted-foreground">Completa laboratorios y proyectos para comprar cosméticos premium.</p>
            <div className="mt-5 flex items-center gap-2 text-xs text-muted-foreground">
              <Gem className="h-3.5 w-3.5 text-primary" />
              <span>{state?.unlockedItems?.length || 0} ítems desbloqueados</span>
            </div>
          </div>
        </section>

        {loading ? (
          <ShopSkeleton />
        ) : (
          <>
            <section className="mb-8 grid gap-4 lg:grid-cols-[1.25fr_2fr]">
              <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Preview de perfil</p>
                <div className="mt-4 flex items-center gap-3">
                  <ProfileAvatar
                    avatarPreset={user?.avatarPreset}
                    iconItemID={state?.equipped?.icon}
                    frameItemID={state?.equipped?.frame}
                    thickFrame
                    className="h-16 w-16"
                  />
                  <div>
                    <p className="text-sm font-semibold text-foreground">@{user?.username || "estudiante"}</p>
                    <div className="mt-2 flex flex-wrap items-center gap-1.5">
                      {(state?.equipped?.badges || []).length > 0
                        ? state?.equipped?.badges.map((badgeID) => <CosmeticToken key={badgeID} kind="badge" itemID={badgeID} size="sm" />)
                        : <p className="text-xs text-muted-foreground">{getCosmeticLabel("badge", undefined)}</p>}
                    </div>
                    <p className="mt-1 text-xs text-muted-foreground">{getCosmeticLabel("frame", state?.equipped?.frame)}</p>
                    <p className="text-xs text-muted-foreground">{getCosmeticLabel("icon", state?.equipped?.icon)}</p>
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
                <p className="text-xs uppercase tracking-[0.16em] text-muted-foreground">Cómo funciona</p>
                <ol className="mt-4 grid gap-3 text-sm text-muted-foreground md:grid-cols-3">
                  <li className="inline-flex items-center gap-2"><Cpu className="h-4 w-4 text-primary" />Gana XP en cursos</li>
                  <li className="inline-flex items-center gap-2"><ScanFace className="h-4 w-4 text-primary" />Desbloquea cosméticos</li>
                  <li className="inline-flex items-center gap-2"><Sparkles className="h-4 w-4 text-primary" />Equipa tu estilo</li>
                </ol>
              </div>
            </section>
            <section className="space-y-8">
              {(["icon", "frame", "badge"] as const).map((kind) => (
                <div key={kind}>
                  <h2 className="mb-3 text-xl font-bold capitalize text-foreground">{kind === "badge" ? "Badges" : `${kind}s`}</h2>
                  <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                    {grouped[kind].map((item) => {
                      const unlocked = hasUnlocked(item.id);
                      const visual = getCosmeticVisual(item.kind, item.id);

                      return (
                        <article
                          key={item.id}
                          className={`rounded-2xl border border-border/30 bg-gradient-to-br ${rarityTone[item.rarity]} p-4`}
                        >
                          <div className="mb-3 flex items-start justify-between gap-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-background/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground">
                              <visual.icon className={`h-4 w-4 ${visual.iconClass}`} /> {item.rarity}
                            </span>
                          </div>

                          <div className="mb-3 flex justify-center">
                            {item.kind === "icon" ? (
                              <ProfileAvatar avatarPreset={user?.avatarPreset} iconItemID={item.id} className="h-14 w-14" />
                            ) : item.kind === "frame" ? (
                              <ProfileAvatar
                                avatarPreset={user?.avatarPreset}
                                iconItemID={state?.equipped?.icon}
                                frameItemID={item.id}
                                thickFrame
                                className="h-14 w-14"
                              />
                            ) : (
                              <CosmeticToken kind={item.kind} itemID={item.id} size="lg" />
                            )}
                          </div>

                          <h3 className="text-base font-semibold text-foreground">{item.name}</h3>
                          <p className="mt-1 text-xs text-muted-foreground">{item.description}</p>

                          <div className="mt-4 flex items-center justify-between">
                            <p className="text-sm font-semibold text-primary">{item.xpPrice} XP</p>
                            {unlocked ? (
                              item.kind === "badge" ? (
                                <span className="text-xs text-muted-foreground">Activa en perfil</span>
                              ) : (
                                <Button asChild size="sm" variant="outline">
                                  <Link to="/profile">Seleccionar en perfil</Link>
                                </Button>
                              )
                            ) : (
                              <Button
                                size="sm"
                                disabled={Boolean(actionByItem[item.id])}
                                onClick={() => void onUnlock(item.id)}
                              >
                                {actionByItem[item.id] ? "Comprando..." : "Desbloquear"}
                              </Button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              ))}

              {/* Logros */}
              <div>
                <h2 className="mb-3 text-xl font-bold text-foreground">Logros</h2>
                <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
                  {MILESTONE_CATALOG.map((m) => {
                    const earned = user?.achievements?.includes(m.id) ?? false;
                    const Icon = m.icon;
                    return (
                      <article
                        key={m.id}
                        className={`rounded-2xl border border-border/30 p-4 ${
                          earned
                            ? "bg-gradient-to-br from-primary/10 via-primary/5 to-background/40"
                            : "bg-background/30 opacity-50"
                        }`}
                        aria-label={earned ? `Logro obtenido: ${m.label}` : `Logro bloqueado: ${m.label}`}
                      >
                        <div className="mb-3 flex items-start justify-between gap-3">
                          <span className={`inline-flex items-center gap-1 rounded-full bg-background/65 px-2.5 py-1 text-[11px] font-semibold uppercase tracking-wide ${earned ? "text-primary" : "text-muted-foreground"}`}>
                            <Icon className="h-4 w-4" /> {earned ? "obtenido" : "bloqueado"}
                          </span>
                        </div>

                        <h3 className="text-base font-semibold text-foreground">{m.label}</h3>
                        <p className="mt-1 text-xs text-muted-foreground">{m.description}</p>

                        <div className="mt-4">
                          <p className={`text-sm font-semibold ${earned ? "text-primary" : "text-muted-foreground"}`}>+{m.xpReward} XP</p>
                        </div>
                      </article>
                    );
                  })}
                </div>
              </div>
            </section>

            <Dialog
              open={feedbackModal.open}
              onOpenChange={(open) => setFeedbackModal((current) => ({ ...current, open }))}
            >
              <DialogContent>
                <DialogHeader>
                  <DialogTitle>{feedbackModal.title}</DialogTitle>
                  <DialogDescription>{feedbackModal.description}</DialogDescription>
                </DialogHeader>
                <DialogFooter>
                  <Button type="button" onClick={() => setFeedbackModal((current) => ({ ...current, open: false }))}>
                    Entendido
                  </Button>
                </DialogFooter>
              </DialogContent>
            </Dialog>
          </>
        )}
      </main>
    </div>
  );
};

const ShopSkeleton = () => {
  return (
    <>
      <section className="mb-8 grid gap-4 lg:grid-cols-[1.25fr_2fr]">
        <div className="rounded-2xl border border-border/35 bg-background/45 p-5">
          <Skeleton className="mb-3 h-4 w-28 rounded-md" />
          <Skeleton className="mb-3 h-9 w-80 max-w-full rounded-md" />
          <Skeleton className="h-4 w-full rounded-md" />
          <Skeleton className="mt-2 h-4 w-5/6 rounded-md" />
          <div className="mt-6 flex gap-3">
            <Skeleton className="h-10 w-28 rounded-md" />
            <Skeleton className="h-10 w-28 rounded-md" />
          </div>
        </div>
        <div className="rounded-2xl border border-border/35 bg-background/45 p-5">
          <Skeleton className="h-4 w-32 rounded-md" />
          <Skeleton className="mt-2 h-10 w-24 rounded-md" />
          <Skeleton className="mt-3 h-4 w-64 max-w-full rounded-md" />
          <Skeleton className="mt-5 h-4 w-40 rounded-md" />
        </div>
      </section>

      <section className="mb-8 grid gap-4 lg:grid-cols-[1.25fr_2fr]">
        <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
          <Skeleton className="mb-4 h-4 w-28 rounded-md" />
          <div className="flex items-center gap-3">
            <Skeleton className="h-16 w-16 rounded-2xl" />
            <div className="space-y-2">
              <Skeleton className="h-4 w-32 rounded-md" />
              <Skeleton className="h-4 w-40 rounded-md" />
              <Skeleton className="h-4 w-24 rounded-md" />
            </div>
          </div>
        </div>
        <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
          <Skeleton className="mb-4 h-4 w-28 rounded-md" />
          <div className="grid gap-3 md:grid-cols-3">
            {Array.from({ length: 3 }).map((_, index) => (
              <Skeleton key={index} className="h-10 rounded-lg" />
            ))}
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {Array.from({ length: 6 }).map((_, index) => (
          <article key={index} className="rounded-2xl border border-border/35 bg-background/35 p-5">
            <Skeleton className="mb-3 h-4 w-24 rounded-full" />
            <Skeleton className="mb-3 h-6 w-5/6 rounded-md" />
            <Skeleton className="mb-2 h-4 w-full rounded-md" />
            <Skeleton className="mb-2 h-4 w-11/12 rounded-md" />
            <Skeleton className="h-10 w-full rounded-md" />
          </article>
        ))}
      </section>
    </>
  );
};

export default Shop;
