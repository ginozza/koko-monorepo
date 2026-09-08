import AutoRenewal from "@/components/billing/AutoRenewal";
import { FormEvent, useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Lock, Sparkles, GraduationCap, Eye } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import RetroAvatar from "@/components/profile/RetroAvatar";
import ProfileAvatar from "@/components/profile/ProfileAvatar";
import SkillHexagon from "@/components/profile/SkillHexagon";
import { csrfHeaders } from "@/lib/csrf";
import { baseAvatarPresetIDs } from "@/lib/avatarGallery";
import { clearBillingState, setSelectedBillingPlan } from "@/lib/billing";
import { CosmeticKind, getCosmeticVisual } from "@/lib/cosmetics";
import { toast } from "sonner";
import { useBadges } from "@/hooks/use-badges";

const API_URL = "/api";

const usernameRegex = /^[a-z0-9._-]{3,40}$/;

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role?: string;
  university?: string;
  bio?: string;
  links?: string[];
  email: string;
  plan: string;
  avatarPreset?: number;
  unlockedItems?: string[];
  equippedFrame?: string;
  equippedBadges?: string[];
  equippedIcon?: string;
  planExpiresAt?: string;
};

const calculateDaysRemaining = (expiresAt?: string) => {
  if (!expiresAt) return null;
  const days = Math.ceil((new Date(expiresAt).getTime() - Date.now()) / (1000 * 60 * 60 * 24));
  return days > 0 ? days : 0;
};

type ProgressMe = {
  globalXp: number;
  domainXp: Record<string, number>;
  skills: Record<string, number>;
  level: number;
  streak: number;
  achievements: string[];
};

type CourseProgress = {
  courseId: string;
  completed: boolean;
  updatedAt: string;
};

type LearningProfile = {
  consistency: number;
  code: number;
  theory: number;
  velocity: number;
  persistence: number;
  depth: number;
  // Granular detail for tooltips
  codeAttempts: number;
  codePassed: number;
  avgCodeScore: number;
  theoryAttempts: number;
  theoryPassed: number;
  avgTheoryScore: number;
  retryRate: number;
  activeDays: number;
  totalSeen: number;
  totalCompleted: number;
};

type ShopState = {
  xp: number;
  items: Array<{
    id: string;
    kind: "icon" | "frame" | "badge";
    name: string;
  }>;
  unlockedItems: string[];
  equipped: {
    icon: string;
    frame: string;
    badge: string;
    badges: string[];
  };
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

// Total number of milestones in the catalog (must match domain/models.go)
const MILESTONE_COUNT = 12;

const Profile = () => {
  const navigate = useNavigate();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingMembership, setUpdatingMembership] = useState(false);
  const [equippingItemID, setEquippingItemID] = useState("");

  const [user, setUser] = useState<SessionUser | null>(null);
  const [progress, setProgress] = useState<ProgressMe | null>(null);
  const [courses, setCourses] = useState<CourseProgress[]>([]);
  const [shopState, setShopState] = useState<ShopState | null>(null);
  const [learningProfile, setLearningProfile] = useState<LearningProfile | null>(null);
  const [courseTitleByID, setCourseTitleByID] = useState<Map<string, string>>(new Map());

  const [nameDraft, setNameDraft] = useState("");
  const [usernameDraft, setUsernameDraft] = useState("");
  const [emailDraft, setEmailDraft] = useState("");
  const [universityDraft, setUniversityDraft] = useState("");
  const [bioDraft, setBioDraft] = useState("");
  const [linksDraft, setLinksDraft] = useState<string[]>([""]);
  const [avatarPresetDraft, setAvatarPresetDraft] = useState(0);

  const [deleteUsernameInput, setDeleteUsernameInput] = useState("");
  const [isDeletingAccount, setIsDeletingAccount] = useState(false);
  const [deleteError, setDeleteError] = useState("");

  const { badges } = useBadges(user?.username);

  useEffect(() => {
    const loadProfile = async () => {
      try {
        const meResponse = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!meResponse.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const session = (await meResponse.json()) as SessionUser;
        setUser(session);

        setNameDraft(session.name || "");
        setUsernameDraft(session.username || "");
        setEmailDraft(session.email || "");
        setUniversityDraft(session.university || "");
        setBioDraft(session.bio || "");
        const initialLinks = (session.links || []).filter((item) => item.trim().length > 0);
        setLinksDraft(initialLinks.length > 0 ? initialLinks : [""]);
        setAvatarPresetDraft(session.avatarPreset || 0);

        const [progressResponse, courseResponse, shopResponse, learningProfileResponse] = await Promise.all([
          fetch(`${API_URL}/progress/me`, { method: "GET", credentials: "include" }),
          fetch(`${API_URL}/progress/courses`, { method: "GET", credentials: "include" }),
          fetch(`${API_URL}/shop/me`, { method: "GET", credentials: "include" }),
          fetch(`${API_URL}/progress/learning-profile/${session.username}`, { method: "GET", credentials: "include" }),
        ]);

        if (progressResponse.ok) {
          const progressPayload = (await progressResponse.json()) as ProgressMe;
          setProgress(progressPayload);
        }

        if (courseResponse.ok) {
          const coursePayload = (await courseResponse.json()) as CourseProgress[];
          setCourses(coursePayload || []);
        }

        if (shopResponse.ok) {
          const shopPayload = (await shopResponse.json()) as ShopState;
          setShopState(shopPayload);
        }

        if (learningProfileResponse.ok) {
          const lp = (await learningProfileResponse.json()) as LearningProfile;
          setLearningProfile(lp);
        }
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setLoading(false);
      }
    };

    void loadProfile();
  }, [navigate]);

  useEffect(() => {
    const loadCourseTitles = async () => {
      try {
        const [gcRes, lpRes] = await Promise.all([
          fetch(`${API_URL}/guided-courses`, { method: "GET", credentials: "include" }),
          fetch(`${API_URL}/learning-paths`, { method: "GET", credentials: "include" })
        ]);

        const newMap = new Map<string, string>();

        if (gcRes.ok) {
          const gcData = (await gcRes.json()) as { items: Array<{ id: string; title: string }> };
          (gcData.items || []).forEach((item) => newMap.set(item.id, item.title));
        }

        if (lpRes.ok) {
          const lpData = (await lpRes.json()) as { items: Array<{ id: string; title: string }> };
          (lpData.items || []).forEach((item) => newMap.set(item.id, item.title));
        }

        setCourseTitleByID(newMap);
      } catch {
        // keep fallback ids when catalog is unavailable
      }
    };

    void loadCourseTitles();
  }, []);

  const enrolledCourses = useMemo(() => {
    return courses
      .filter((item) => !item.completed)
      .map((item) => ({
        ...item,
        title: courseTitleByID.get(item.courseId) || item.courseId,
      }))
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }, [courses, courseTitleByID]);

  const unlockedByKind = useMemo(() => {
    const items = shopState?.items || [];
    const unlocked = new Set(shopState?.unlockedItems || []);
    return {
      icon: items.filter((item) => item.kind === "icon" && unlocked.has(item.id)),
      frame: items.filter((item) => item.kind === "frame" && unlocked.has(item.id)),
      badge: items.filter((item) => item.kind === "badge" && unlocked.has(item.id)),
    };
  }, [shopState]);

  const equippedBadges = useMemo(() => shopState?.equipped?.badges || [], [shopState?.equipped?.badges]);
  const isStaffProfile = user?.role === "instructor" || user?.role === "admin";

  const skillPoints = useMemo(() => {
    const lp = learningProfile;

    const detail = (passed: number, total: number, extra?: string) => {
      if (!total) return "Sin actividad registrada";
      const base = `${passed} de ${total} aprobados`;
      return extra ? `${base} · ${extra}` : base;
    };

    return [
      {
        label: "Teoría",
        value: lp?.theory ?? 0,
        detail: lp
          ? detail(lp.theoryPassed, lp.theoryAttempts, lp.theoryAttempts > 0 ? `Promedio: ${lp.avgTheoryScore}%` : undefined)
          : undefined,
      },
      {
        label: "Código",
        value: lp?.code ?? 0,
        detail: lp
          ? detail(lp.codePassed, lp.codeAttempts, lp.codeAttempts > 0 ? `Promedio: ${lp.avgCodeScore}%` : undefined)
          : undefined,
      },
      {
        label: "Persistencia",
        value: lp?.persistence ?? 0,
        detail: lp
          ? lp.theoryAttempts + lp.codeAttempts > 0
            ? `${100 - Math.round(lp.retryRate)}% aprobados al primer intento`
            : "Sin actividad registrada"
          : undefined,
      },
      {
        label: "Profundidad",
        value: lp?.depth ?? 0,
        detail: lp
          ? lp.totalSeen > 0
            ? `${lp.totalCompleted} de ${lp.totalSeen} actividades al 100%`
            : "Sin actividad registrada"
          : undefined,
      },
      {
        label: "Velocidad",
        value: lp?.velocity ?? 0,
        detail: lp ? "Completaciones por día activo (meta: 5/día)" : undefined,
      },
      {
        label: "Consistencia",
        value: lp?.consistency ?? 0,
        detail: lp
          ? `${lp.activeDays} de 30 días activos`
          : undefined,
      },
    ];
  }, [learningProfile]);

  const onChangeLink = (index: number, value: string) => {
    setLinksDraft((current) => current.map((item, idx) => (idx === index ? value : item)));
  };

  const onAddLink = () => {
    setLinksDraft((current) => [...current, ""]);
  };

  const onRemoveLink = (index: number) => {
    setLinksDraft((current) => {
      if (current.length <= 1) {
        return [""];
      }
      const next = current.filter((_, idx) => idx !== index);
      return next.length > 0 ? next : [""];
    });
  };

  const onSave = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    const normalizedUsername = usernameDraft.trim().toLowerCase();
    const normalizedEmail = emailDraft.trim().toLowerCase();

    if (!usernameRegex.test(normalizedUsername)) {
      toast.error("Username inválido", {
        description: "Usa entre 3 y 40 caracteres: a-z, 0-9, punto, guion o guion bajo.",
      });
      return;
    }

    if (!normalizedEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(normalizedEmail)) {
      toast.error("Correo inválido", {
        description: "Ingresa un correo válido para actualizar tu perfil.",
      });
      return;
    }

    const preparedLinks = linksDraft
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const invalidLink = preparedLinks.find((item) => {
      try {
        const parsed = new URL(item);
        return parsed.protocol !== "http:" && parsed.protocol !== "https:";
      } catch {
        return true;
      }
    });

    if (invalidLink) {
      toast.error("Link inválido", {
        description: `Verifica la URL: ${invalidLink}`,
      });
      return;
    }

    setSaving(true);
    try {
      const response = await fetch(`${API_URL}/auth/profile`, {
        method: "PATCH",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...csrfHeaders(),
        },
        body: JSON.stringify({
          name: nameDraft.trim(),
          username: normalizedUsername,
          email: normalizedEmail,
          university: universityDraft.trim(),
          bio: bioDraft.trim(),
          links: preparedLinks,
          avatarPreset: avatarPresetDraft,
        }),
      });

      if (!response.ok) {
        const failure = (await response.json().catch(() => ({ error: "No fue posible actualizar el perfil." }))) as {
          error?: string;
        };
        toast.error("No se pudo guardar", {
          description: failure.error || "No fue posible actualizar el perfil.",
        });
        return;
      }

      const payload = (await response.json()) as SessionUser;
      setUser(payload);
      setNameDraft(payload.name || "");
      setUsernameDraft(payload.username || normalizedUsername);
      setEmailDraft(payload.email || normalizedEmail);
      setUniversityDraft(payload.university || "");
      setBioDraft(payload.bio || "");
      setLinksDraft(preparedLinks.length > 0 ? preparedLinks : [""]);
      setAvatarPresetDraft(payload.avatarPreset || 0);

      toast.success("Perfil actualizado", {
        description: "Los cambios se guardaron correctamente.",
      });
    } catch {
      toast.error("No se pudo guardar", {
        description: "No fue posible conectar con el servidor.",
      });
    } finally {
      setSaving(false);
    }
  };

  const onLogout = async () => {
    try {
      await fetch(`${API_URL}/auth/logout`, {
        method: "POST",
        credentials: "include",
      });
    } finally {
      clearBillingState();
      navigate("/login", { replace: true });
    }
  };

  const onUpgradeMembership = () => {
    if (user?.plan === "free_trial") {
      setSelectedBillingPlan("base");
      navigate("/billing?plan=base");
    } else if (user?.plan === "base") {
      setSelectedBillingPlan("pro");
      navigate("/billing?plan=pro");
    } else if (user?.plan === "pro") {
      setSelectedBillingPlan("plus");
      navigate("/billing?plan=plus");
    }
  };

  const onCancelMembership = async () => {
    setUpdatingMembership(true);
    try {
      const response = await fetch(`${API_URL}/billing/cancel`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json", ...csrfHeaders(),
        },
        
      });

      if (!response.ok) {
        const failure = (await response.json().catch(() => ({ error: "No fue posible actualizar la membresía." }))) as {
          error?: string;
        };
        toast.error("No se pudo actualizar", {
          description: failure.error || "No fue posible actualizar la membresía.",
        });
        return;
      }

      const updatedUser = (await response.json()) as SessionUser;
      setUser(updatedUser);
      toast.success("Membresía actualizada", {
        description: "La renovación quedó cancelada. Conservas el acceso hasta el vencimiento.",
      });
    } catch (error) {
      console.error(error);
      toast.error("Error de conexión", {
        description: "No se pudo actualizar la membresía.",
      });
    } finally {
      setUpdatingMembership(false);
    }
  };

  const handleDeleteAccount = async () => {
    if (deleteUsernameInput !== user?.username) {
      setDeleteError("El nombre de usuario no coincide");
      return;
    }
    setDeleteError("");
    setIsDeletingAccount(true);
    try {
      const res = await fetch("/api/auth/delete-account", {
        method: "POST",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Error al eliminar la cuenta");
      toast.success("Cuenta en proceso de eliminación", {
        description: "Tu sesión ha sido cerrada.",
      });
      window.location.href = "/login";
    } catch (e) {
      toast.error("Error", { description: "Hubo un problema al procesar la solicitud." });
      setIsDeletingAccount(false);
    }
  };

  const onEquipCosmetic = async (itemID: string) => {
    if (!itemID) {
      return;
    }

    setEquippingItemID(itemID);
    try {
      const response = await fetch(`${API_URL}/shop/equip`, {
        method: "POST",
        credentials: "include",
        headers: {
          "Content-Type": "application/json",
          ...csrfHeaders(),
        },
        body: JSON.stringify({ itemId: itemID }),
      });

      if (!response.ok) {
        const failure = (await response.json().catch(() => ({ error: "No fue posible equipar este cosmético." }))) as {
          error?: string;
        };
        toast.error("No se pudo equipar", {
          description: failure.error || "No fue posible equipar este cosmético.",
        });
        return;
      }

      const payload = (await response.json()) as ShopState;
      setShopState(payload);
    } catch {
      toast.error("No se pudo equipar", {
        description: "No fue posible conectar con el servidor.",
      });
    } finally {
      setEquippingItemID("");
    }
  };

  return (
    <div className="bn-page">
      <main className="bn-container py-8 md:py-10">
        <section className="bn-hero-block mb-7 grid gap-8 lg:grid-cols-[1.3fr_1fr]">
          <div>
            <p className="mb-3 inline-flex items-center gap-2 rounded-full bg-primary/15 px-3 py-1 text-xs font-semibold uppercase tracking-[0.18em] text-primary">
              <Sparkles className="h-3.5 w-3.5" /> Tu identidad
            </p>
            <h1 className="text-3xl font-bold md:text-5xl">Perfil</h1>
            <p className="mt-2 text-sm text-muted-foreground md:text-base">
              {isStaffProfile
                ? "Ajusta tu identidad académica y datos de perfil en un solo lugar."
                : "Ajusta tu identidad académica, visual y de membresía en un solo lugar."}
            </p>
          </div>

          <div className="rounded-2xl border border-border/35 bg-background/35 p-5">
            <p className="text-xs uppercase tracking-[0.14em] text-muted-foreground">Resumen</p>
            <div className="mt-4 flex items-center gap-3">
              <ProfileAvatar
                avatarPreset={avatarPresetDraft}
                iconItemID={shopState?.equipped.icon}
                frameItemID={shopState?.equipped.frame}
                thickFrame
                className="h-12 w-12"
              />
              <div>
                <p className="text-sm font-semibold text-foreground">@{usernameDraft || "estudiante"}</p>
                <p className="text-xs text-muted-foreground">{emailDraft || "correo pendiente"}</p>
                <p className="text-xs text-muted-foreground">{universityDraft || "Universidad no especificada"}</p>
                {!isStaffProfile ? (
                  <div className="mt-1 flex flex-wrap gap-1">
                    {equippedBadges.length > 0
                      ? equippedBadges.map((badgeID) => <CosmeticToken key={badgeID} kind="badge" itemID={badgeID} size="sm" />)
                      : <span className="text-[11px] text-muted-foreground">Sin badges</span>}
                  </div>
                ) : null}
              </div>
            </div>
            {!isStaffProfile ? (
              <div className="mt-4 grid grid-cols-2 gap-2 text-xs">
                <div className="rounded-xl bg-background/50 p-2">
                  <p className="text-muted-foreground">XP Global</p>
                  <p className="text-lg font-semibold text-foreground">{progress?.globalXp || 0}</p>
                </div>
                <div className="rounded-xl bg-background/50 p-2">
                  <p className="text-muted-foreground">Nivel</p>
                  <p className="text-lg font-semibold text-foreground">{progress?.level || 1}</p>
                </div>
              </div>
            ) : null}
            <div className="mt-4 border-t border-border/30 pt-4">
              <Button type="button" variant="ghost" size="sm" className="w-full justify-start text-destructive hover:text-destructive/80" onClick={() => void onLogout()}>
                Cerrar sesión
              </Button>
            </div>
          </div>
        </section>

        {loading ? (
          <ProfileSkeleton />
        ) : (
          <section className="grid gap-5 lg:grid-cols-12">
            <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
              <h2 className="mb-1 text-2xl font-bold text-foreground">Editar perfil</h2>
              <p className="mb-4 text-sm text-muted-foreground">Administra foto, username, correo, descripción y links públicos.</p>

              <form className="space-y-4" onSubmit={onSave}>
                <div>
                  <Label className="mb-2 block">Foto de perfil</Label>
                  <div className="mb-3 flex flex-wrap gap-2">
                    {baseAvatarPresetIDs.map((presetID) => {
                      const selected = !shopState?.equipped.icon && avatarPresetDraft === presetID;
                      return (
                        <button
                          key={`avatar-${presetID}`}
                          type="button"
                          onClick={() => {
                            setAvatarPresetDraft(presetID);
                            if (shopState?.equipped.icon) {
                              void onEquipCosmetic("none-icon");
                            }
                          }}
                          className={`rounded-xl border p-1.5 transition ${selected ? "border-primary bg-primary/10" : "border-border/40"}`}
                          aria-label={`Seleccionar avatar ${presetID + 1}`}
                        >
                          <RetroAvatar avatarPreset={presetID} className="h-10 w-10" />
                        </button>
                      );
                    })}
                    {unlockedByKind.icon.map((item) => {
                      const selected = shopState?.equipped.icon === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void onEquipCosmetic(item.id)}
                          disabled={equippingItemID === item.id}
                          className={`rounded-xl border p-1.5 transition ${selected ? "border-primary bg-primary/10" : "border-border/40"}`}
                          aria-label={`Seleccionar icono ${item.name}`}
                        >
                          <ProfileAvatar avatarPreset={avatarPresetDraft} iconItemID={item.id} thickFrame className="h-10 w-10" />
                        </button>
                      );
                    })}
                  </div>

                  <p className="mb-1 text-[11px] uppercase tracking-[0.12em] text-muted-foreground">Frame</p>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => void onEquipCosmetic("none-frame")}
                      disabled={equippingItemID === "none-frame"}
                      className={`rounded-xl border p-1.5 transition ${!shopState?.equipped.frame ? "border-primary bg-primary/10" : "border-border/40"}`}
                      aria-label="Quitar frame"
                    >
                      <span className="inline-flex h-10 w-10 items-center justify-center rounded-md border border-border/40 bg-background/70">
                        <Lock className="h-4 w-4 text-muted-foreground" />
                      </span>
                    </button>
                    {unlockedByKind.frame.map((item) => {
                      const selected = shopState?.equipped.frame === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => void onEquipCosmetic(item.id)}
                          disabled={equippingItemID === item.id}
                          className={`rounded-xl border p-1.5 transition ${selected ? "border-primary bg-primary/10" : "border-border/40"}`}
                          aria-label={`Seleccionar frame ${item.name}`}
                        >
                          <ProfileAvatar
                            avatarPreset={avatarPresetDraft}
                            iconItemID={shopState?.equipped.icon}
                            frameItemID={item.id}
                            thickFrame
                            className="h-10 w-10"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="mt-4 rounded-xl border border-border/30 bg-background/50 p-3">
                  <p className="mb-2 text-sm font-semibold text-foreground">Badges activas</p>
                  <p className="mb-2 text-xs text-muted-foreground">Las badges se equipan automáticamente al desbloquearse.</p>
                  <div className="flex flex-wrap gap-1.5">
                    {equippedBadges.length > 0
                      ? equippedBadges.map((badgeID) => <CosmeticToken key={badgeID} kind="badge" itemID={badgeID} size="sm" />)
                      : <span className="text-xs text-muted-foreground">Sin badges desbloqueadas aún.</span>}
                  </div>
                  <Button asChild size="sm" variant="secondary" className="mt-3">
                    <Link to="/shop">Abrir tienda</Link>
                  </Button>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  <div className="space-y-2">
                    <Label htmlFor="name">Nombre visible</Label>
                    <Input id="name" value={nameDraft} onChange={(event) => setNameDraft(event.target.value)} maxLength={60} />
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="username">Username</Label>
                    <Input
                      id="username"
                      value={usernameDraft}
                      onChange={(event) => setUsernameDraft(event.target.value.toLowerCase())}
                      maxLength={40}
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                    />
                  </div>
                </div>

                <div className="space-y-2">
                  <Label htmlFor="email">Correo</Label>
                  <Input
                    id="email"
                    type="email"
                    value={emailDraft}
                    onChange={(event) => setEmailDraft(event.target.value)}
                    maxLength={120}
                    autoCapitalize="none"
                    autoCorrect="off"
                    spellCheck={false}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="university">Universidad (opcional)</Label>
                  <Input
                    id="university"
                    value={universityDraft}
                    onChange={(event) => setUniversityDraft(event.target.value)}
                    maxLength={120}
                    placeholder="Ej: Universidad del Magdalena"
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="bio">Descripción</Label>
                  <Textarea id="bio" value={bioDraft} onChange={(event) => setBioDraft(event.target.value)} maxLength={280} className="min-h-[110px]" />
                </div>

                <div className="space-y-2">
                  <Label>Links</Label>
                  <div className="grid gap-2">
                    {linksDraft.map((item, idx) => (
                      <div key={`link-${idx}`} className="flex gap-2">
                        <Input
                          value={item}
                          onChange={(event) => onChangeLink(idx, event.target.value)}
                          placeholder={`https://tu-link-${idx + 1}.com`}
                        />
                        <Button
                          type="button"
                          variant="outline"
                          onClick={() => onRemoveLink(idx)}
                          disabled={linksDraft.length <= 1}
                        >
                          Quitar
                        </Button>
                      </div>
                    ))}
                  </div>
                  <Button type="button" variant="outline" onClick={onAddLink}>Añadir link</Button>
                </div>

                <div className="flex flex-wrap gap-2">
                  <Button type="submit" disabled={saving}>{saving ? "Guardando..." : "Guardar"}</Button>
                </div>
              </form>
            </article>

            {!isStaffProfile ? (
              <>
                <div className="flex flex-col gap-5 lg:col-span-5">
                  <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
                    <h2 className="mb-1 text-xl font-bold text-foreground">Membresía</h2>
                    <p className="text-sm text-muted-foreground">
                      {user?.plan === "plus"
                        ? "Estás en el plan máximo. Disfruta de revisiones prioritarias y rutas personalizadas."
                        : user?.plan === "pro"
                        ? "Tienes acceso a laboratorios, monitorías grupales y grabaciones."
                        : user?.plan === "free_trial"
                        ? "Estás en la prueba gratuita. Suscríbete para acceder a todo el contenido."
                        : "Actualmente estás en Plan Base. Puedes mejorar cuando quieras."}
                    </p>

                    <div className="mt-4 flex items-center justify-between rounded-xl bg-background/55 px-4 py-3">
                      <div>
                        <p className="text-xs uppercase tracking-wide text-muted-foreground">Plan actual</p>
                        <p className="text-base font-semibold text-foreground">
                          {user?.plan === "plus" ? "Plan Plus" : user?.plan === "pro" ? "Plan Pro" : user?.plan === "free_trial" ? "Prueba Gratis" : "Plan Base"}
                        </p>
                      </div>
                      {user?.planExpiresAt ? (
                        <div className="text-right">
                          <p className="text-xs uppercase tracking-wide text-muted-foreground">Tiempo restante</p>
                          <p className={`text-base font-bold ${(calculateDaysRemaining(user.planExpiresAt) ?? 0) <= 7 ? "text-destructive" : "text-primary"}`}>
                            {calculateDaysRemaining(user.planExpiresAt)} días
                          </p>
                        </div>
                      ) : null}
                    </div>

                    <AutoRenewal />
                    <div className="mt-4 flex flex-wrap gap-2">
                      <Button type="button" onClick={onUpgradeMembership} disabled={user?.plan === "plus"}>
                        {user?.plan === "plus" ? "Plan Plus activo" : user?.plan === "pro" ? "Mejorar a Plus" : user?.plan === "free_trial" ? "Elegir plan" : "Mejorar membresía"}
                      </Button>

                      <AlertDialog>
                        <AlertDialogTrigger asChild>
                          <Button type="button" variant="outline" disabled={updatingMembership || user?.plan === "free_trial"}>
                            {updatingMembership ? "Actualizando..." : "Cancelar membresía"}
                          </Button>
                        </AlertDialogTrigger>
                        <AlertDialogContent>
                          <AlertDialogHeader>
                            <AlertDialogTitle>¿Cancelar la renovación?</AlertDialogTitle>
                            <AlertDialogDescription>
                              Se detendrán los próximos cobros. Conservarás tu plan hasta terminar el período pagado.
                            </AlertDialogDescription>
                          </AlertDialogHeader>
                          <AlertDialogFooter>
                            <AlertDialogCancel>Volver</AlertDialogCancel>
                            <AlertDialogAction onClick={() => void onCancelMembership()}>
                              Confirmar cancelación
                            </AlertDialogAction>
                          </AlertDialogFooter>
                        </AlertDialogContent>
                      </AlertDialog>
                    </div>
                  </article>
                  <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
                    <h2 className="mb-1 text-xl font-bold text-foreground flex items-center gap-2">
                      <GraduationCap className="h-5 w-5 text-accent" />
                      Certificaciones
                    </h2>
                    <p className="mb-4 text-sm text-muted-foreground">Insignias verificables obtenidas al completar cursos.</p>
                    {badges.length === 0 ? (
                      <p className="text-sm text-muted-foreground">Aún no tienes certificaciones. Completa cursos para obtenerlas.</p>
                    ) : (
                      <div className="space-y-2">
                        {badges.map((badge) => (
                          <div key={badge.id} className="flex items-start gap-3 rounded-xl bg-background/50 p-3">
                            <div className="flex-1 min-w-0">
                              <p className="text-sm font-medium text-foreground">
                                {badge.courseTitle || badge.badgeClass?.name || badge.badgeClassId}
                              </p>
                              <p className="text-xs text-muted-foreground line-clamp-1">{badge.courseDescription || badge.badgeClass?.description}</p>
                              <p className="text-xs text-accent mt-1">
                                Obtenida: {new Date(badge.issuedOn).toLocaleDateString("es-CO")}
                              </p>
                            </div>
                            <Link
                              to={`/badges/${badge.id}`}
                              target="_blank"
                              rel="noreferrer"
                              className="shrink-0 inline-flex items-center gap-1 text-xs text-muted-foreground hover:text-foreground transition-colors"
                              title="Ver certificación"
                            >
                              <Eye className="h-4 w-4" />
                            </Link>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>

                  <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
                    <h2 className="mb-1 text-xl font-bold text-foreground">Cursos inscritos actuales</h2>
                    <p className="mb-4 text-sm text-muted-foreground">Rutas activas con avance reciente.</p>
                    {enrolledCourses.length === 0 ? (
                      <p className="text-sm text-muted-foreground">No tienes cursos activos en este momento.</p>
                    ) : (
                      <div className="space-y-2">
                        {enrolledCourses.map((item) => (
                          <article key={item.courseId} className="rounded-xl bg-background/50 p-3">
                            <p className="text-sm font-medium text-foreground">{item.title}</p>
                            <p className="text-xs text-muted-foreground">Último avance: {new Date(item.updatedAt).toLocaleString("es-CO")}</p>
                          </article>
                        ))}
                      </div>
                    )}
                  </article>

                  <article className="rounded-2xl border border-border/30 bg-background/35 p-5">
                    <h2 className="mb-1 text-xl font-bold text-foreground">Perfil de aprendizaje</h2>
                    <p className="mb-4 text-sm text-muted-foreground">
                      Seis ejes: Teoría, Código, Persistencia, Profundidad, Velocidad y Consistencia.
                    </p>
                    <div className="flex justify-center">
                      <SkillHexagon points={skillPoints} />
                    </div>
                  </article>
                </div>

                <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4 lg:col-span-12">
                  <article className="rounded-2xl bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">XP Global</p>
                    <p className="text-2xl font-semibold text-foreground">{progress?.globalXp || 0}</p>
                  </article>
                  <article className="rounded-2xl bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">Nivel</p>
                    <p className="text-2xl font-semibold text-foreground">{progress?.level || 1}</p>
                  </article>
                  <article className="rounded-2xl bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">Racha</p>
                    <p className="text-2xl font-semibold text-foreground">{progress?.streak || 0} días</p>
                  </article>
                  <article className="rounded-2xl bg-background/40 p-4">
                    <p className="text-xs text-muted-foreground">Logros</p>
                    <p className="text-2xl font-semibold text-foreground">
                      {progress?.achievements?.length || 0}
                      <span className="ml-1 text-base font-normal text-muted-foreground">/ {MILESTONE_COUNT}</span>
                    </p>
                  </article>
                </section>

                {/* ── Zona de Peligro: solo eliminar cuenta ── */}
                <article className="rounded-2xl border border-destructive/30 bg-destructive/5 p-5 lg:col-span-12">
                  <h2 className="mb-1 text-xl font-bold text-destructive">Zona de Peligro</h2>
                  <p className="mb-4 text-sm text-muted-foreground">
                    Al solicitar la eliminación, tu cuenta entrará en un período de gracia de 30 días. Si no vuelves a iniciar sesión en ese tiempo, se eliminará de forma permanente e irrecuperable.
                  </p>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button type="button" variant="destructive">
                        Solicitar eliminación de cuenta
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>¿Estás seguro de eliminar tu cuenta?</AlertDialogTitle>
                        <AlertDialogDescription>
                          Tu cuenta será eliminada en 30 días si no vuelves a iniciar sesión. Toda tu información, progreso y compras se perderán permanentemente.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <div className="my-4">
                        <Label htmlFor="confirm-username" className="text-sm text-foreground mb-2 block">
                          Escribe <span className="font-bold select-none">{user?.username}</span> para confirmar
                        </Label>
                        <Input
                          id="confirm-username"
                          value={deleteUsernameInput}
                          onChange={(e) => {
                            setDeleteUsernameInput(e.target.value);
                            setDeleteError("");
                          }}
                          placeholder={user?.username}
                          className="mb-2"
                        />
                        {deleteError && (
                          <p className="text-sm font-medium text-destructive">{deleteError}</p>
                        )}
                      </div>
                      <AlertDialogFooter>
                        <AlertDialogCancel onClick={() => {
                          setDeleteUsernameInput("");
                          setDeleteError("");
                        }}>Volver</AlertDialogCancel>
                        <Button
                          variant="destructive"
                          disabled={deleteUsernameInput !== user?.username || isDeletingAccount}
                          onClick={() => void handleDeleteAccount()}
                        >
                          {isDeletingAccount ? "Procesando..." : "Eliminar permanentemente"}
                        </Button>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </article>
              </>
            ) : null}
          </section>
        )}
      </main>
    </div>
  );
};

const ProfileSkeleton = () => {
  return (
    <section className="grid gap-5 lg:grid-cols-12">
      <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-7">
        <div className="flex items-start gap-4">
          <Skeleton className="h-20 w-20 rounded-2xl" />
          <div className="flex-1 space-y-3">
            <Skeleton className="h-8 w-64 rounded-md" />
            <Skeleton className="h-4 w-40 rounded-md" />
            <Skeleton className="h-4 w-56 rounded-md" />
            <div className="flex gap-2 pt-1">
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
              <Skeleton className="h-6 w-16 rounded-full" />
            </div>
          </div>
        </div>
        <Skeleton className="mt-5 h-4 w-full rounded-md" />
        <Skeleton className="mt-2 h-4 w-11/12 rounded-md" />
        <div className="mt-6 grid grid-cols-2 gap-2">
          <Skeleton className="h-20 rounded-xl" />
          <Skeleton className="h-20 rounded-xl" />
        </div>
      </article>

      <article className="rounded-2xl border border-border/30 bg-background/35 p-5 lg:col-span-5">
        <Skeleton className="mb-4 h-6 w-48 rounded-md" />
        <div className="grid gap-3 sm:grid-cols-2">
          {Array.from({ length: 6 }).map((_, index) => (
            <Skeleton key={index} className="h-20 rounded-xl" />
          ))}
        </div>
      </article>
    </section>
  );
};

export default Profile;
