import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, Crown, Flame, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import RetroAvatar from "@/components/profile/RetroAvatar";
import PlatformHeader from "@/components/layout/PlatformHeader";
import { getCosmeticVisual } from "@/lib/cosmetics";

const API_URL = "/api";

type SessionUser = {
  id: string;
  username: string;
  avatarPreset?: number;
};

type RankingEntry = {
  rank: number;
  userId: string;
  name: string;
  username: string;
  avatarPreset: number;
  level: number;
  streak: number;
  globalXp: number;
  badge?: string;
};

const rankTones = [
  "from-amber-300/35 via-amber-100/10 to-background/20",
  "from-slate-300/35 via-slate-100/10 to-background/20",
  "from-orange-300/30 via-orange-100/10 to-background/20",
] as const;

const BadgeToken = ({ badgeID }: { badgeID?: string }) => {
  const visual = getCosmeticVisual("badge", badgeID);
  const Icon = visual.icon;
  return (
    <span className={`inline-flex h-7 w-7 items-center justify-center rounded-xl border ${visual.ringClass} ${visual.surfaceClass}`}>
      <Icon className={`h-3.5 w-3.5 ${visual.iconClass}`} />
    </span>
  );
};

const Rankings = () => {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [entries, setEntries] = useState<RankingEntry[]>([]);
  const [loading, setLoading] = useState(true);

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

        const rankingResponse = await fetch(`${API_URL}/progress/rankings?limit=30`, {
          method: "GET",
          credentials: "include",
        });

        if (rankingResponse.ok) {
          const rankingPayload = (await rankingResponse.json()) as RankingEntry[];
          setEntries(rankingPayload || []);
        }
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [navigate]);

  const podium = useMemo(() => entries.slice(0, 3), [entries]);
  const others = useMemo(() => entries.slice(3), [entries]);
  const topXP = entries[0]?.globalXp || 1;

  return (
    <div className="bn-page">
      <PlatformHeader user={user} />

      <main className="bn-container py-8 md:py-10">
        <section className="bn-hero-block mb-8 grid gap-8 lg:grid-cols-[1.35fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <Trophy className="h-3.5 w-3.5" /> Ranking semanal
            </p>
            <h1 className="text-3xl font-bold leading-tight md:text-5xl">Top global</h1>
            <p className="mt-3 max-w-xl text-sm text-muted-foreground md:text-base">
              Sube posiciones ganando XP en laboratorios, exámenes y proyectos.
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              <Button asChild>
                <Link to="/shop" className="gap-2">
                  Ir a tienda XP <ArrowRight className="h-4 w-4" />
                </Link>
              </Button>
              <Button asChild variant="secondary">
                <Link to="/courses">Seguir acumulando XP</Link>
              </Button>
            </div>
          </div>

          <div className="relative overflow-hidden rounded-2xl border border-border/35 bg-background/45 p-5">
            <div className="absolute -right-12 -top-10 h-32 w-32 rounded-full bg-primary/35 blur-2xl" />
            <p className="text-xs uppercase tracking-[0.2em] text-muted-foreground">Tu posición actual</p>
            {entries.find((item) => item.userId === user?.id) ? (
              <div className="mt-4 space-y-3">
                <p className="text-4xl font-bold text-primary">
                  #{entries.find((item) => item.userId === user?.id)?.rank}
                </p>
                <p className="text-sm text-muted-foreground">
                  {entries.find((item) => item.userId === user?.id)?.globalXp} XP totales
                </p>
                <p className="text-xs text-muted-foreground/80">
                  Mantén tu racha para escalar más rápido.
                </p>
              </div>
            ) : (
              <p className="mt-4 text-sm text-muted-foreground">Sin posición por ahora.</p>
            )}
          </div>
        </section>

        {loading ? (
          <RankingsSkeleton />
        ) : (
          <>
            <section className="mb-8 grid gap-4 md:grid-cols-3">
              {podium.map((entry, index) => (
                <article
                  key={entry.userId}
                  className={`relative overflow-hidden rounded-2xl border border-border/35 bg-gradient-to-br ${rankTones[index]} p-5`}
                >
                  <div className="mb-4 flex items-center justify-between">
                    <p className="text-xs font-semibold uppercase tracking-[0.16em] text-muted-foreground">Puesto {entry.rank}</p>
                    <Crown className="h-4 w-4 text-primary" />
                  </div>
                  <div className="flex items-center gap-3">
                    <RetroAvatar avatarPreset={entry.avatarPreset} className="h-12 w-12" />
                    <div>
                      <Link to={`/profiles/${entry.username}`} className="text-lg font-bold text-foreground transition hover:text-primary">
                        {entry.name}
                      </Link>
                      <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        @{entry.username} <BadgeToken badgeID={entry.badge} />
                      </p>
                    </div>
                  </div>
                  <div className="mt-4 flex items-center justify-between text-sm">
                    <span className="inline-flex items-center gap-1 text-primary">
                      <Sparkles className="h-4 w-4" /> {entry.globalXp} XP
                    </span>
                    <span className="inline-flex items-center gap-1 text-muted-foreground">
                      <Flame className="h-4 w-4 text-orange-300" /> {entry.streak}d
                    </span>
                  </div>
                </article>
              ))}
            </section>

            <section className="space-y-3">
              {others.map((entry) => {
                const progress = Math.max(4, Math.round((entry.globalXp / topXP) * 100));
                return (
                  <article
                    key={entry.userId}
                    className="grid gap-3 rounded-2xl border border-border/25 bg-background/35 p-4 md:grid-cols-[auto_1fr_auto] md:items-center"
                  >
                    <p className="text-xl font-bold text-primary/85">#{entry.rank}</p>
                    <div className="space-y-2">
                      <div className="flex items-center gap-3">
                        <RetroAvatar avatarPreset={entry.avatarPreset} className="h-9 w-9" />
                        <div>
                          <Link to={`/profiles/${entry.username}`} className="text-sm font-semibold text-foreground transition hover:text-primary">
                            {entry.name}
                          </Link>
                          <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                            @{entry.username} <BadgeToken badgeID={entry.badge} />
                          </p>
                        </div>
                      </div>
                      <div className="h-1.5 overflow-hidden rounded-full bg-muted/70">
                        <div className="h-full rounded-full bg-gradient-to-r from-primary via-secondary to-primary" style={{ width: `${progress}%` }} />
                      </div>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold text-foreground">{entry.globalXp} XP</p>
                      <p className="text-xs text-muted-foreground">Nivel {entry.level} · {entry.streak}d</p>
                    </div>
                  </article>
                );
              })}
            </section>
          </>
        )}
      </main>
    </div>
  );
};

const RankingsSkeleton = () => {
  return (
    <>
      <section className="mb-8 grid gap-4 md:grid-cols-3">
        {Array.from({ length: 3 }).map((_, index) => (
          <article key={index} className="rounded-2xl border border-border/35 bg-background/35 p-5">
            <Skeleton className="mb-4 h-4 w-24 rounded-full" />
            <div className="flex items-center gap-3">
              <Skeleton className="h-12 w-12 rounded-full" />
              <div className="space-y-2">
                <Skeleton className="h-5 w-40 rounded-md" />
                <Skeleton className="h-4 w-28 rounded-md" />
              </div>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <Skeleton className="h-4 w-20 rounded-md" />
              <Skeleton className="h-4 w-16 rounded-md" />
            </div>
          </article>
        ))}
      </section>

      <section className="space-y-3">
        {Array.from({ length: 5 }).map((_, index) => (
          <article key={index} className="grid gap-3 rounded-2xl border border-border/25 bg-background/35 p-4 md:grid-cols-[auto_1fr_auto] md:items-center">
            <Skeleton className="h-6 w-10 rounded-md" />
            <div className="space-y-2">
              <div className="flex items-center gap-3">
                <Skeleton className="h-9 w-9 rounded-full" />
                <div className="space-y-2">
                  <Skeleton className="h-4 w-36 rounded-md" />
                  <Skeleton className="h-3 w-24 rounded-md" />
                </div>
              </div>
              <Skeleton className="h-1.5 w-full rounded-full" />
            </div>
            <div className="space-y-2 text-right">
              <Skeleton className="ml-auto h-4 w-16 rounded-md" />
              <Skeleton className="ml-auto h-3 w-20 rounded-md" />
            </div>
          </article>
        ))}
      </section>
    </>
  );
};

export default Rankings;
