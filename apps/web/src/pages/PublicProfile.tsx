import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Download, Flame, GraduationCap, Sparkles, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import { CosmeticKind, getCosmeticLabel, getCosmeticVisual } from "@/lib/cosmetics";
import { useBadges } from "@/hooks/use-badges";

const API_URL = "/api";

type SessionUser = {
  id: string;
  username: string;
  avatarPreset?: number;
};

type PublicProfile = {
  id: string;
  name: string;
  username: string;
  university?: string;
  bio?: string;
  links?: string[];
  avatarPreset: number;
  level: number;
  streak: number;
  globalXp: number;
  skills: Record<string, number>;
  achievements: string[];
  badge?: string;
  badges?: string[];
  frame?: string;
  icon?: string;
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

const PublicProfilePage = () => {
  const navigate = useNavigate();
  const { username = "", userID = "" } = useParams();

  const [sessionUser, setSessionUser] = useState<SessionUser | null>(null);
  const [profile, setProfile] = useState<PublicProfile | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const { badges } = useBadges(profile?.username);

  const skillPoints = useMemo(() => {
    if (!profile) return [];
    const rawSkills = profile.skills || {};
    
    // Asymptotic progression formula for 0-100 scale: Final = min(100, floor(100 * (1 - exp(-XP / 1000))))
    const calc = (xp: number) => Math.min(100, Math.floor(100 * (1 - Math.exp(-(xp || 0) / 1000))));

    return [
      { label: "Fundamentos Teóricos", value: calc(rawSkills["theory"]) },
      { label: "Implementación Práctica", value: calc(rawSkills["implementation"]) },
      { label: "Resolución de Problemas", value: calc(rawSkills["problem_solving"]) },
      { label: "Diseño y Arquitectura", value: calc(rawSkills["architecture"]) },
      { label: "Rendimiento y Optimización", value: calc(rawSkills["performance"]) },
      { label: "Buenas Prácticas", value: calc(rawSkills["best_practices"]) },
    ];
  }, [profile]);

  const resolvedBadges = profile?.badges && profile.badges.length > 0
    ? profile.badges
    : (profile?.badge ? [profile.badge] : []);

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
        setSessionUser(mePayload);

        const endpoint = userID
          ? `${API_URL}/profiles/id/${encodeURIComponent(userID)}`
          : `${API_URL}/profiles/${encodeURIComponent(username)}`;

        const response = await fetch(endpoint, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          setError("No encontramos este perfil.");
          setProfile(null);
          return;
        }

        const payload = (await response.json()) as PublicProfile;
        setProfile(payload);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadData();
  }, [navigate, username, userID]);

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <Button asChild variant="outline" className="mb-5 gap-2">
          <Link to="/community"><ArrowLeft className="h-4 w-4" />Volver</Link>
        </Button>

        {loading ? (
          <PublicProfileSkeleton />
        ) : error ? (
          <p className="text-sm text-destructive">{error}</p>
        ) : profile ? (
          <section className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
            <article className="bn-hero-block">
              <div className="flex flex-wrap items-start gap-4">
                <ProfileAvatar
                  avatarPreset={profile.avatarPreset}
                  iconItemID={profile.icon}
                  frameItemID={profile.frame}
                  className="h-20 w-20"
                />
                <div>
                  <h1 className="text-3xl font-bold text-foreground md:text-4xl">{profile.name}</h1>
                  <p className="mt-1 text-sm text-muted-foreground">@{profile.username}</p>
                  <p className="mt-1 inline-flex items-center gap-1.5 text-sm text-muted-foreground">
                    <GraduationCap className="h-4 w-4 text-primary" />
                    {profile.university || "Universidad no especificada"}
                  </p>
                  <div className="mt-2 flex flex-wrap items-center gap-1.5">
                    {resolvedBadges.length > 0
                      ? resolvedBadges.map((badgeID) => <CosmeticToken key={badgeID} kind="badge" itemID={badgeID} size="sm" />)
                      : <p className="text-xs text-muted-foreground">{getCosmeticLabel("badge", undefined)}</p>}
                  </div>
                </div>
              </div>

              <p className="mt-5 text-sm text-muted-foreground">{profile.bio || "Este usuario aún no agregó una descripción."}</p>

              {profile.links && profile.links.length > 0 ? (
                <div className="mt-4 flex flex-wrap gap-2">
                  {profile.links.map((linkItem) => (
                    <a
                      key={linkItem}
                      href={linkItem}
                      target="_blank"
                      rel="noreferrer"
                      className="rounded-full border border-border/40 px-3 py-1 text-xs text-muted-foreground transition hover:border-primary/50 hover:text-primary"
                    >
                      {linkItem}
                    </a>
                  ))}
                </div>
              ) : null}
            </article>

            <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
              <h2 className="mb-4 text-xl font-bold text-foreground">Estadísticas académicas</h2>
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-xl bg-background/50 p-3">
                  <p className="text-xs text-muted-foreground">XP Global</p>
                  <p className="inline-flex items-center gap-1 text-lg font-semibold text-foreground">
                    <Sparkles className="h-4 w-4 text-primary" /> {profile.globalXp}
                  </p>
                </div>
                <div className="rounded-xl bg-background/50 p-3">
                  <p className="text-xs text-muted-foreground">Nivel</p>
                  <p className="inline-flex items-center gap-1 text-lg font-semibold text-foreground">
                    <Trophy className="h-4 w-4 text-primary" /> {profile.level}
                  </p>
                </div>
                <div className="rounded-xl bg-background/50 p-3">
                  <p className="text-xs text-muted-foreground">Racha</p>
                  <p className="inline-flex items-center gap-1 text-lg font-semibold text-foreground">
                    <Flame className="h-4 w-4 text-orange-300" /> {profile.streak}d
                  </p>
                </div>
                <div className="rounded-xl bg-background/50 p-3">
                  <p className="text-xs text-muted-foreground">Logros</p>
                  <p className="text-lg font-semibold text-foreground">{profile.achievements?.length || 0}</p>
                </div>
              </div>

              {badges.length > 0 && (
                <div className="mt-4 rounded-xl border border-border/30 bg-background/50 p-3">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground mb-2 flex items-center gap-1.5">
                    <GraduationCap className="h-3.5 w-3.5 text-accent" /> Certificaciones
                  </p>
                  <div className="space-y-1.5">
                    {badges.map((badge) => (
                      <div key={badge.id} className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-1.5 min-w-0">
                          <GraduationCap className="h-3.5 w-3.5 shrink-0 text-accent" />
                          <span className="text-foreground truncate">{badge.courseTitle || badge.badgeClass?.name || badge.badgeClassId}</span>
                        </div>
                        <a
                          href={`/api/badges/${badge.id}`}
                          target="_blank"
                          rel="noreferrer"
                          className="shrink-0 text-muted-foreground hover:text-foreground ml-2"
                          title="Ver credencial verificable"
                        >
                          <Download className="h-3 w-3" />
                        </a>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-4 rounded-xl border border-border/30 bg-background/50 p-3">
                <p className="text-xs uppercase tracking-wide text-muted-foreground">Cosméticos activos</p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <div className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-background/70 px-2 py-1">
                    <div className="flex items-center gap-1">
                      {resolvedBadges.length > 0
                        ? resolvedBadges.map((badgeID) => <CosmeticToken key={badgeID} kind="badge" itemID={badgeID} size="sm" />)
                        : null}
                    </div>
                    <span className="text-xs text-muted-foreground">{resolvedBadges.length > 0 ? `${resolvedBadges.length} badges activas` : getCosmeticLabel("badge", undefined)}</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-background/70 px-2 py-1">
                    <CosmeticToken kind="frame" itemID={profile.frame} size="sm" />
                    <span className="text-xs text-muted-foreground">{getCosmeticLabel("frame", profile.frame)}</span>
                  </div>
                  <div className="inline-flex items-center gap-2 rounded-full border border-border/40 bg-background/70 px-2 py-1">
                    <CosmeticToken kind="icon" itemID={profile.icon} size="sm" />
                    <span className="text-xs text-muted-foreground">{getCosmeticLabel("icon", profile.icon)}</span>
                  </div>
                </div>
              </div>
            </article>
          </section>
        ) : null}
      </main>
    </div>
  );
};

const PublicProfileSkeleton = () => {
  return (
    <section className="grid gap-5 lg:grid-cols-[1.1fr_1fr]">
      <article className="bn-hero-block">
        <div className="flex flex-wrap items-start gap-4">
          <Skeleton className="h-20 w-20 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-8 w-64 rounded-md" />
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="h-4 w-52 rounded-md" />
            <div className="flex flex-wrap gap-1.5 pt-1">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </div>
        <Skeleton className="mt-5 h-4 w-full rounded-md" />
        <Skeleton className="mt-2 h-4 w-11/12 rounded-md" />
      </article>

      <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
        <Skeleton className="mb-4 h-6 w-56 rounded-md" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-xl" />
          ))}
        </div>
      </article>
    </section>
  );
};

export default PublicProfilePage;
