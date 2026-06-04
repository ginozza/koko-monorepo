import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import Editor from "@monaco-editor/react";
import {
  ArrowLeft,
  BookMarked,
  Clock,
  Edit,
  GraduationCap,
  Hourglass,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
} from "@/components/ui/dialog";

const API_URL = "/api";

type SessionUser = {
  id: string;
  name: string;
  username: string;
  role: string;
  plan: string;
  avatarPreset?: number;
};

type CourseStatus = "draft" | "pending" | "published";
type DomainType = "compilers" | "operating-systems" | "ai" | "data-structures" | "networks" | "databases" | "cybersecurity";
type TierType = "base" | "pro";
type CodeLanguage = "python" | "c";
type RuntimeProfile = "minimal" | "posix" | "libs" | "posix-libs";

type ActivityType =
  | "reading"
  | "mcq"
  | "true_false"
  | "fill_blank"
  | "short_answer"
  | "output_prediction"
  | "matching"
  | "code"
  | "lab"
  | "video";

type TestCaseDraft = {
  id: string;
  input: string;
  expectedOutput: string;
  hidden: boolean;
};

type MatchingPair = {
  id: string;
  left: string;
  right: string;
};

type ActivityDraft = {
  id: string;
  title: string;
  type: ActivityType;
  prompt: string;
  estimatedMinutes?: number;
  readingContent: string;
  language: CodeLanguage;
  runtimeProfile: RuntimeProfile;
  requiresPosix: boolean;
  requiresLibraries: boolean;
  starterCode: string;
  expectedOutput: string;
  options: string[];
  correctIndex: number;
  correctIndexes: number[];
  trueFalseAnswer: boolean;
  blankAnswer: string;
  shortAnswer: string;
  predictionCode: string;
  predictionOutput: string;
  matchingPairs: MatchingPair[];
  testCases: TestCaseDraft[];
  bunnyVideoId: string;
  videoUrl: string;
};

type ClassDraft = {
  id: string;
  title: string;
  summary: string;
  activities: ActivityDraft[];
};

type CourseDraft = {
  id: string;
  title: string;
  subtitle: string;
  videoUrl: string;
  domain: DomainType;
  tier: TierType;
  estimatedHours: number;
  completionXP: number;
  status: CourseStatus;
  createdBy: string;
  coMonitors?: string;
  createdAt: string;
  whatYouWillLearn?: string[];
  skills?: string[];
  level?: "Principiante" | "Intermedio" | "Avanzado";
  classes: ClassDraft[];
};

type NewCourseDraft = {
  title: string;
  subtitle: string;
  videoUrl: string;
  domain: DomainType;
  tier: TierType;
};

type Tab = "courses" | "create" | "edit";

const nowID = () => `${Date.now()}-${Math.random().toString(16).slice(2, 8)}`;
const randomSuffix = () => Math.random().toString(36).slice(2, 7);
const slugify = (value: string) => value
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .toLowerCase()
  .replace(/[^a-z0-9]+/g, "-")
  .replace(/^-+|-+$/g, "")
  .slice(0, 32);
const buildCourseID = (title: string, domain: DomainType) => `${domain}-${slugify(title) || "curso"}-${randomSuffix()}`;

const monacoLangFromCodeLanguage = (language: CodeLanguage): "python" | "c" => (
  language === "c" ? "c" : "python"
);

const normalizeCodeLanguage = (language: string): CodeLanguage => {
  const normalized = language.toLowerCase();
  return normalized === "c" || normalized === "cpp" || normalized === "c++" ? "c" : "python";
};

const profileFlagsByRuntime: Record<RuntimeProfile, { requiresPosix: boolean; requiresLibraries: boolean }> = {
  minimal: { requiresPosix: false, requiresLibraries: false },
  posix: { requiresPosix: true, requiresLibraries: false },
  libs: { requiresPosix: false, requiresLibraries: true },
  "posix-libs": { requiresPosix: true, requiresLibraries: true },
};

const runtimeProfileLabel: Record<RuntimeProfile, string> = {
  minimal: "Minimal (sin POSIX y sin librerias extra)",
  posix: "POSIX (sin librerias extra)",
  libs: "Con librerias (sin POSIX)",
  "posix-libs": "POSIX + librerias",
};

const deriveRuntimeProfile = (requiresPosix: boolean, requiresLibraries: boolean): RuntimeProfile => {
  if (requiresPosix && requiresLibraries) {
    return "posix-libs";
  }
  if (requiresPosix) {
    return "posix";
  }
  if (requiresLibraries) {
    return "libs";
  }
  return "minimal";
};

const parseMarkdownPreviewBlocks = (markdown?: string): Array<{ type: "h1" | "h2" | "h3" | "p" | "ul" | "code"; text?: string; items?: string[] }> => {
  if (!markdown) return [];
  const lines = markdown.replace(/\r/g, "").split("\n");
  const blocks: Array<{ type: "h1" | "h2" | "h3" | "p" | "ul" | "code"; text?: string; items?: string[] }> = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index];
    const trimmed = line.trim();

    if (!trimmed) {
      index += 1;
      continue;
    }

    if (trimmed.startsWith("```")) {
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      blocks.push({ type: "code", text: codeLines.join("\n") });
      index += 1;
      continue;
    }

    if (trimmed.startsWith("### ")) {
      blocks.push({ type: "h3", text: trimmed.replace(/^###\s+/, "") });
      index += 1;
      continue;
    }

    if (trimmed.startsWith("## ")) {
      blocks.push({ type: "h2", text: trimmed.replace(/^##\s+/, "") });
      index += 1;
      continue;
    }

    if (trimmed.startsWith("# ")) {
      blocks.push({ type: "h1", text: trimmed.replace(/^#\s+/, "") });
      index += 1;
      continue;
    }

    if (/^[-*]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (index < lines.length && /^\s*[-*]\s+/.test(lines[index])) {
        items.push(lines[index].replace(/^\s*[-*]\s+/, "").trim());
        index += 1;
      }
      blocks.push({ type: "ul", items });
      continue;
    }

    const paragraphLines: string[] = [trimmed];
    index += 1;
    while (index < lines.length && lines[index].trim() && !/^#{1,3}\s+/.test(lines[index].trim()) && !/^\s*[-*]\s+/.test(lines[index]) && !lines[index].trim().startsWith("```")) {
      paragraphLines.push(lines[index].trim());
      index += 1;
    }
    blocks.push({ type: "p", text: paragraphLines.join(" ") });
  }

  return blocks;
};

const emptyActivity = (type: ActivityType): ActivityDraft => ({
  id: `activity-${nowID()}`,
  title: "Actividad nueva",
  type,
  prompt: "",
  estimatedMinutes: 10,
  readingContent: "",
  language: "python",
  runtimeProfile: "minimal",
  requiresPosix: false,
  requiresLibraries: false,
  starterCode: "",
  expectedOutput: "",
  options: ["", ""],
  correctIndex: 0,
  correctIndexes: [0],
  trueFalseAnswer: true,
  blankAnswer: "",
  shortAnswer: "",
  predictionCode: "",
  predictionOutput: "",
  matchingPairs: [
    { id: `pair-${nowID()}`, left: "", right: "" },
    { id: `pair-${nowID()}`, left: "", right: "" },
  ],
  testCases: [
    { id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false },
  ],
  bunnyVideoId: "",
  videoUrl: "",
});

const emptyClass = (): ClassDraft => ({
  id: `class-${nowID()}`,
  title: "Nueva clase",
  summary: "",
  activities: [emptyActivity("reading")],
});

const activityTypeLabel: Record<ActivityType, string> = {
  reading: "Solo lectura",
  mcq: "Respuesta multiple",
  true_false: "Verdadero/Falso",
  fill_blank: "Fill in",
  short_answer: "Respuesta corta",
  output_prediction: "Prediccion de salida",
  matching: "Emparejar",
  code: "Codigo",
  lab: "Laboratorio",
  video: "Video",
};

const allowedTypesByTier = (tier: TierType): ActivityType[] => {
  if (tier === "pro") {
    return ["reading", "video", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab"];
  }
  return ["reading", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab"];
};

const normalizeStoredCourses = (courses: CourseDraft[]): CourseDraft[] => courses.map((course) => ({
  ...course,
  classes: course.classes.map((courseClass) => ({
    ...courseClass,
    activities: courseClass.activities.map((activity) => {
      const language = normalizeCodeLanguage(activity.language || "python");
      const resolvedCorrectIndexes = Array.isArray(activity.correctIndexes)
        ? activity.correctIndexes.filter((idx) => idx >= 0 && idx < (activity.options?.length || 0))
        : [];
      const fallbackIndexes = typeof activity.correctIndex === "number" ? [activity.correctIndex] : [0];
      const correctIndexes = (resolvedCorrectIndexes.length > 0 ? resolvedCorrectIndexes : fallbackIndexes)
        .filter((idx) => idx >= 0 && idx < (activity.options?.length || 0));

      const requiresPosix = Boolean(activity.requiresPosix);
      const requiresLibraries = Boolean(activity.requiresLibraries);
      const runtimeProfile = activity.runtimeProfile || deriveRuntimeProfile(requiresPosix, requiresLibraries);

      return {
        ...activity,
        language,
        runtimeProfile,
        requiresPosix,
        requiresLibraries,
        options: activity.options && activity.options.length >= 2 ? activity.options : ["", ""],
        correctIndexes: correctIndexes.length > 0 ? correctIndexes : [0],
        correctIndex: correctIndexes[0] ?? 0,
      };
    }),
  })),
}));

const seedFromCatalog = async (): Promise<CourseDraft[]> => {
  const loaded = await readRemoteCourses();
  return loaded || [];
};

const readRemoteCourses = async (): Promise<CourseDraft[] | null> => {
  try {
    const response = await fetch(`${API_URL}/instructor/content/catalog`, {
      method: "GET",
      credentials: "include",
    });

    if (!response.ok) {
      return null;
    }

    const parsed = (await response.json()) as CourseDraft[];
    if (!Array.isArray(parsed) || parsed.length === 0) {
      return [];
    }

    return normalizeStoredCourses(parsed);
  } catch {
    return null;
  }
};

const persistCourses = async (courses: CourseDraft[]) => {
  await fetch(`${API_URL}/instructor/content/catalog`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(courses),
  });
};

const ContentManagement = () => {
  const navigate = useNavigate();
  const [authorized, setAuthorized] = useState(false);
  const [loading, setLoading] = useState(true);
  const [user, setUser] = useState<SessionUser | null>(null);
  const [tab, setTab] = useState<Tab>("courses");

  const [courses, setCourses] = useState<CourseDraft[]>([]);
  const [coursesLoading, setCoursesLoading] = useState(false);

  const [editingCourse, setEditingCourse] = useState<CourseDraft | null>(null);
  const [selectedClassID, setSelectedClassID] = useState("");
  const [selectedActivityID, setSelectedActivityID] = useState("");

  const [newCourse, setNewCourse] = useState<NewCourseDraft>({
    title: "",
    subtitle: "",
    videoUrl: "",
    domain: "compilers",
    tier: "base",
  });

  const [savingCourse, setSavingCourse] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [catalogReady, setCatalogReady] = useState(false);
  const [courseError, setCourseError] = useState("");
  const [courseSuccess, setCourseSuccess] = useState("");

  // Bunny CDN connectivity is checked server-side. API keys are never exposed to the frontend.
  // Video uploads flow through POST /api/instructor/upload to keep credentials secure.
  const [bunnyConnected, setBunnyConnected] = useState(false);

  useEffect(() => {
    const checkAccess = async () => {
      try {
        const response = await fetch(`${API_URL}/auth/me`, {
          method: "GET",
          credentials: "include",
        });

        if (!response.ok) {
          navigate("/login", { replace: true });
          return;
        }

        const payload = (await response.json()) as SessionUser;
        setUser(payload);

        const isInstructor = payload.role === "instructor" || payload.role === "admin";
        if (!isInstructor) {
          navigate("/dashboard", { replace: true });
          return;
        }

        setAuthorized(true);
        setCoursesLoading(true);
        const loaded = await readRemoteCourses();
        if (loaded && loaded.length > 0) {
          setCourses(loaded);
        } else {
          const seed = await seedFromCatalog();
          setCourses(seed);
        }
        setCatalogReady(true);
      } catch {
        navigate("/login", { replace: true });
      } finally {
        setCoursesLoading(false);
        setLoading(false);
      }
    };

    void checkAccess();
  }, [navigate]);

  const editingClass = useMemo(() => {
    if (!editingCourse) {
      return null;
    }
    return editingCourse.classes.find((item) => item.id === selectedClassID) || null;
  }, [editingCourse, selectedClassID]);

  const editingActivity = useMemo(() => {
    if (!editingClass) {
      return null;
    }
    return editingClass.activities.find((item) => item.id === selectedActivityID) || null;
  }, [editingClass, selectedActivityID]);

  const updateEditingCourse = (updater: (course: CourseDraft) => CourseDraft) => {
    setEditingCourse((current) => {
      if (!current) {
        return current;
      }
      return updater(current);
    });
  };

  const handleCreateCourse = async () => {
    setCourseError("");
    setCourseSuccess("");

    if (!newCourse.title.trim() || !newCourse.subtitle.trim()) {
      setCourseError("El titulo y subtitulo son requeridos.");
      return;
    }

    setSavingCourse(true);
    try {
      const generatedID = buildCourseID(newCourse.title, newCourse.domain);
      const created: CourseDraft = {
        id: generatedID,
        title: newCourse.title.trim(),
        subtitle: newCourse.subtitle.trim(),
        domain: newCourse.domain,
        tier: newCourse.tier,
        estimatedHours: 0,
        completionXP: 0,
        status: "draft",
        createdBy: user?.username || "unknown",
        createdAt: new Date().toISOString(),
        whatYouWillLearn: [],
        skills: [],
        level: "intermediate",
        classes: [emptyClass()],
      };

      const next = [...courses, created];
      setCourses(next);
      if (catalogReady) {
        void persistCourses(next);
      }

      setCourseSuccess(`Curso "${created.title}" creado.`);
      setNewCourse({ title: "", subtitle: "", videoUrl: "", domain: "compilers", tier: "base" });
      setTab("courses");
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = (courseID: string) => {
    if (!window.confirm("Eliminar este curso? Esta accion no se puede deshacer.")) {
      return;
    }
    const next = courses.filter((item) => item.id !== courseID);
    setCourses(next);
    if (catalogReady) {
      void persistCourses(next);
    }
    setCourseSuccess("Curso eliminado.");
  };

  const openCourseEditor = (course: CourseDraft) => {
    setCourseError("");
    setCourseSuccess("");
    const copy = normalizeStoredCourses([JSON.parse(JSON.stringify(course)) as CourseDraft])[0];
    setEditingCourse(copy);
    setSelectedClassID(copy.classes[0]?.id || "");
    setSelectedActivityID("");
    setTab("edit");
  };

  const saveEditedCourse = async () => {
    if (!editingCourse) {
      return;
    }

    if (!editingCourse.title.trim()) {
      setCourseError("El curso debe tener titulo.");
      return;
    }

    setSavingEdit(true);
    try {
      let totalMinutes = 0;
      const normalized = {
        ...editingCourse,
        classes: editingCourse.classes.map((courseClass) => ({
          ...courseClass,
          activities: courseClass.activities.map((activity) => {
            totalMinutes += activity.estimatedMinutes || 10;
            if (activity.type === "mcq") {
              const options = activity.options.length >= 2 ? activity.options : ["", ""];
              const validIndexes = activity.correctIndexes.filter((idx) => idx >= 0 && idx < options.length);
              const correctIndexes = validIndexes.length > 0 ? validIndexes : [0];
              return {
                ...activity,
                options,
                correctIndexes,
                correctIndex: correctIndexes[0],
              };
            }

            if ((activity.type === "code" || activity.type === "lab") && activity.testCases.length === 0) {
              return {
                ...activity,
                language: normalizeCodeLanguage(activity.language),
                runtimeProfile: deriveRuntimeProfile(activity.requiresPosix, activity.requiresLibraries),
                testCases: [{ id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }],
              };
            }

            if (activity.type === "code" || activity.type === "lab") {
              return {
                ...activity,
                language: normalizeCodeLanguage(activity.language),
                runtimeProfile: deriveRuntimeProfile(activity.requiresPosix, activity.requiresLibraries),
              };
            }

            return activity;
          }),
        })),
      };
      
      normalized.estimatedHours = Math.round((totalMinutes / 60) * 10) / 10;

      const next = courses.map((item) => (item.id === normalized.id ? normalized : item));
      setCourses(next);
      if (catalogReady) {
        void persistCourses(next);
      }
      await fetch(`${API_URL}/instructor/courses/${encodeURIComponent(normalized.id)}/metadata`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          whatYouWillLearn: normalized.whatYouWillLearn || [],
          skills: normalized.skills || [],
          estimatedDurationHours: normalized.estimatedHours || 0,
          level: normalized.level || "intermediate",
        }),
      });
      setCourseSuccess(`Cambios guardados en "${normalized.title}".`);
      setEditingCourse(null);
      setSelectedClassID("");
      setSelectedActivityID("");
      setTab("courses");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleSubmitForApproval = async () => {
    if (!editingCourse) return;
    
    // First save as draft to ensure latest version is in catalog
    await saveEditedCourse();
    
    setSavingEdit(true);
    try {
      const payload = {
        target: "catalog_course",
        operation: "update",
        entityId: editingCourse.id,
        title: `Aprobar curso: ${editingCourse.title}`,
        summary: `El monitor @${user?.username} solicita la aprobación del curso "${editingCourse.title}" para su publicación en el catálogo.`,
      };
      
      const response = await fetch("/api/instructor/proposals", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      
      if (response.ok) {
        setCourseSuccess("Solicitud de aprobación enviada. El curso aparecerá en el dashboard de administrador.");
        setTab("courses");
        setEditingCourse(null);
      } else {
        const errorData = await response.json().catch(() => ({}));
        setCourseError(errorData.error || "No se pudo enviar la solicitud de aprobación.");
      }
    } catch (err) {
      setCourseError("Error de conexión al enviar la solicitud.");
    } finally {
      setSavingEdit(false);
    }
  };

  const addClassToCourse = () => {
    updateEditingCourse((course) => {
      const nextClass = emptyClass();
      const next = { ...course, classes: [...course.classes, nextClass] };
      setSelectedClassID(nextClass.id);
      setSelectedActivityID(nextClass.activities[0].id);
      return next;
    });
  };

  const removeClassFromCourse = (classID: string) => {
    updateEditingCourse((course) => {
      const nextClasses = course.classes.filter((item) => item.id !== classID);
      const fallback = nextClasses[0];
      setSelectedClassID(fallback?.id || "");
      setSelectedActivityID(fallback?.activities[0]?.id || "");
      return { ...course, classes: nextClasses };
    });
  };

  const addActivityToClass = (classID: string, type: ActivityType) => {
    updateEditingCourse((course) => {
      const nextClasses = course.classes.map((courseClass) => {
        if (courseClass.id !== classID) {
          return courseClass;
        }
        const newActivity = emptyActivity(type);
        setSelectedActivityID(newActivity.id);
        return { ...courseClass, activities: [...courseClass.activities, newActivity] };
      });
      return { ...course, classes: nextClasses };
    });
  };

  const removeActivityFromClass = (classID: string, activityID: string) => {
    updateEditingCourse((course) => {
      const nextClasses = course.classes.map((courseClass) => {
        if (courseClass.id !== classID) {
          return courseClass;
        }

        const nextActivities = courseClass.activities.filter((item) => item.id !== activityID);
        if (selectedClassID === classID) {
          setSelectedActivityID(nextActivities[0]?.id || "");
        }

        return { ...courseClass, activities: nextActivities };
      });
      return { ...course, classes: nextClasses };
    });
  };

  const patchSelectedClass = (patch: Partial<ClassDraft>) => {
    if (!editingClass) {
      return;
    }
    updateEditingCourse((course) => ({
      ...course,
      classes: course.classes.map((item) => (item.id === editingClass.id ? { ...item, ...patch } : item)),
    }));
  };

  const patchSelectedActivity = (patch: Partial<ActivityDraft>) => {
    if (!editingClass || !editingActivity) {
      return;
    }
    updateEditingCourse((course) => ({
      ...course,
      classes: course.classes.map((item) => {
        if (item.id !== editingClass.id) {
          return item;
        }
        return {
          ...item,
          activities: item.activities.map((activity) => (
            activity.id === editingActivity.id ? { ...activity, ...patch } : activity
          )),
        };
      }),
    }));
  };

  // Check Bunny connectivity via backend (never exposes API keys to client)
  useEffect(() => { fetch(`${API_URL}/instructor/bunny/status`, { credentials: "include" }).then(r => r.ok && r.json().then((d: any) => setBunnyConnected(d.connected || false))).catch(() => {}) }, []);
  const readingPreviewBlocks = editingActivity?.type === "reading"
    ? parseMarkdownPreviewBlocks(editingActivity.readingContent)
    : [];

  if (loading) {
    return (
      <div className="bn-page">
        <main className="bn-container py-8">
          <ContentManagementSkeleton />
        </main>
      </div>
    );
  }

  if (!authorized) {
    return null;
  }

  return (
    <div className="bn-page">
      <main className="bn-container py-8">
        <div className="mb-8">
          <div className="flex items-center gap-3">
            <BookMarked className="h-8 w-8 text-primary" />
            <div>
              <h1 className="text-3xl font-bold text-foreground">Contenido</h1>
              <p className="text-sm text-muted-foreground">
                Editor LMS completo por curso, clase y actividad.
              </p>
            </div>
          </div>
        </div>

        {editingCourse?.tier === "pro" && !bunnyConnected ? (
          <div className="mb-5 rounded-xl border border-amber-500/35 bg-amber-500/10 px-4 py-3 text-sm text-amber-100">
            Para subir videos guiados a Bunny falta configurar las credenciales en el servidor (BUNNY_STORAGE_ACCESS_KEY, BUNNY_STORAGE_ZONE).
          </div>
        ) : null}

        <div className="mb-6 flex gap-2 border-b border-border/30">
          <button
            onClick={() => setTab("courses")}
            className={`px-4 py-3 text-sm font-semibold transition ${
              tab === "courses" ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Mis cursos ({courses.length})
          </button>
          <button
            onClick={() => setTab("create")}
            className={`px-4 py-3 text-sm font-semibold transition ${
              tab === "create" ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"
            }`}
          >
            Crear curso
          </button>
          {editingCourse ? (
            <button
              onClick={() => setTab("edit")}
              className={`px-4 py-3 text-sm font-semibold transition ${
                tab === "edit" ? "border-b-2 border-primary text-primary" : "text-muted-foreground hover:text-foreground"
              }`}
            >
              Editando: {editingCourse.title}
            </button>
          ) : null}
        </div>

        {courseError ? <p className="mb-3 text-sm text-destructive">{courseError}</p> : null}
        {courseSuccess ? <p className="mb-3 text-sm text-emerald-300">{courseSuccess}</p> : null}

        {tab === "courses" ? (
          <section>
            {coursesLoading ? (
              <ContentManagementListSkeleton />
            ) : (
              <div className="grid gap-4">
                {courses.map((course) => (
                  <article key={course.id} className="rounded-2xl border border-border/30 bg-background/35 p-5">
                    <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                      <div className="flex-1">
                        <h3 className="text-lg font-semibold text-foreground">{course.title}</h3>
                        <p className="text-sm text-muted-foreground">{course.subtitle}</p>
                        <div className="mt-3 flex flex-wrap gap-3 text-xs">
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <GraduationCap className="h-3.5 w-3.5" /> {course.classes.length} clases
                          </span>
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            <Clock className="h-3.5 w-3.5" /> {course.estimatedHours} horas
                          </span>
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            {course.completionXP} XP
                          </span>
                          <span className="inline-flex items-center gap-1 text-muted-foreground">
                            {course.tier === "pro" ? "Pro" : "Base"}
                          </span>
                          <span
                            className={`inline-flex items-center gap-1 rounded-full px-2.5 py-1 ${
                              course.status === "published"
                                ? "bg-emerald-500/15 text-emerald-300"
                                : course.status === "pending"
                                  ? "bg-amber-500/15 text-amber-300"
                                  : "bg-slate-500/15 text-slate-300"
                            }`}
                          >
                            {course.status === "pending" ? <Hourglass className="h-3 w-3" /> : null}
                            {course.status === "published" ? "Publicado" : course.status === "pending" ? "Pendiente" : "Borrador"}
                          </span>
                        </div>
                      </div>

                      <div className="flex gap-2 md:flex-col">
                        <Button variant="outline" size="sm" className="gap-1.5" onClick={() => openCourseEditor(course)}>
                          <Edit className="h-4 w-4" /> Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-destructive hover:bg-destructive/10"
                          onClick={() => handleDeleteCourse(course.id)}
                        >
                          <Trash2 className="h-4 w-4" /> Borrar
                        </Button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        ) : null}

        {tab === "create" ? (
          <section className="max-w-2xl rounded-2xl border border-border/30 bg-background/35 p-8">
            <h2 className="mb-6 text-2xl font-bold text-foreground">Crear nuevo curso</h2>
            <div className="space-y-5">
              <div>
                <label className="block text-sm font-semibold text-foreground">Titulo del curso</label>
                <input
                  className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                  value={newCourse.title}
                  onChange={(event) => setNewCourse({ ...newCourse, title: event.target.value })}
                />
              </div>
              <div>
                <label className="block text-sm font-semibold text-foreground">Descripcion breve</label>
                <input
                  className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                  value={newCourse.subtitle}
                  onChange={(event) => setNewCourse({ ...newCourse, subtitle: event.target.value })}
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="create-video">Video de introducción (YouTube/Link)</Label>
                <Input
                  id="create-video"
                  placeholder="https://www.youtube.com/watch?v=..."
                  value={newCourse.videoUrl}
                  onChange={(event) => setNewCourse({ ...newCourse, videoUrl: event.target.value })}
                />
              </div>
              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-foreground">Dominio</label>
                  <select
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={newCourse.domain}
                    onChange={(event) => setNewCourse({ ...newCourse, domain: event.target.value as DomainType })}
                  >
                    <option value="compilers">Compiladores</option>
                    <option value="operating-systems">Sistemas Operativos</option>
                    <option value="ai">IA</option>
                    <option value="data-structures">Estructuras de Datos</option>
                    <option value="networks">Redes</option>
                    <option value="databases">Bases de Datos</option>
                    <option value="cybersecurity">Ciberseguridad</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Tipo</label>
                  <select
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={newCourse.tier}
                    onChange={(event) => setNewCourse({ ...newCourse, tier: event.target.value as TierType })}
                  >
                    <option value="base">Base</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
              </div>
              <p className="rounded-xl border border-border/35 bg-background/40 px-4 py-3 text-xs text-muted-foreground">
                El ID tecnico se genera automaticamente con dominio + nombre del curso + sufijo aleatorio.
              </p>
              <div className="flex gap-2 pt-2">
                <Button disabled={savingCourse} onClick={() => void handleCreateCourse()} className="gap-2">
                  {savingCourse ? (
                    <>
                      <Loader2 className="h-4 w-4 animate-spin" />
                      Creando...
                    </>
                  ) : (
                    <>
                      <Plus className="h-4 w-4" />
                      Crear curso
                    </>
                  )}
                </Button>
                <Button variant="outline" onClick={() => setTab("courses")}>Cancelar</Button>
              </div>
            </div>
          </section>
        ) : null}

        {tab === "edit" && editingCourse ? (
          <section className="space-y-4">
            <div className="rounded-2xl border border-border/30 bg-background/35 p-5">
              <div className="mb-4 flex items-center justify-between gap-2">
                <h2 className="text-xl font-semibold text-foreground">Editor de curso</h2>
                <div className="flex flex-wrap gap-2 items-center">
                  <Button
                    variant="outline"
                    onClick={() => {
                      setEditingCourse(null);
                      setSelectedClassID("");
                      setSelectedActivityID("");
                      setTab("courses");
                    }}
                  >
                    <ArrowLeft className="mr-1.5 h-4 w-4" /> Volver
                  </Button>
                  
                  <Button onClick={() => void saveEditedCourse()} disabled={savingEdit} className="gap-2">
                    <Save className="h-4 w-4" /> {savingEdit ? "Guardando..." : "Guardar Borrador"}
                  </Button>
                  
                  {user?.role === "instructor" && (
                    <Button 
                      variant="secondary" 
                      onClick={() => void handleSubmitForApproval()} 
                      disabled={savingEdit}
                      className="gap-2 bg-purple-600 text-white hover:bg-purple-700"
                    >
                      <Send className="h-4 w-4" /> Enviar para Revisión
                    </Button>
                  )}
                </div>
              </div>

              <div className="grid gap-4 md:grid-cols-2">
                <div>
                  <label className="block text-sm font-semibold text-foreground">Titulo</label>
                  <input
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={editingCourse.title}
                    onChange={(event) => setEditingCourse({ ...editingCourse, title: event.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Descripcion</label>
                  <input
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={editingCourse.subtitle}
                    onChange={(event) => setEditingCourse({ ...editingCourse, subtitle: event.target.value })}
                  />
                </div>

                <div className="space-y-2">
                  <Label htmlFor="edit-video">Video de introducción (YouTube/Link)</Label>
                  <Input
                    id="edit-video"
                    placeholder="https://www.youtube.com/watch?v=..."
                    value={editingCourse.videoUrl || ""}
                    onChange={(event) => setEditingCourse({ ...editingCourse, videoUrl: event.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Tipo de curso</label>
                  <select
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={editingCourse.tier}
                    onChange={(event) => {
                      const nextTier = event.target.value as TierType;
                      setEditingCourse({ ...editingCourse, tier: nextTier });
                    }}
                  >
                    <option value="base">Base</option>
                    <option value="pro">Pro</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Estado</label>
                  <select
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm disabled:opacity-60"
                    value={editingCourse.status}
                    onChange={(event) => setEditingCourse({ ...editingCourse, status: event.target.value as CourseStatus })}
                    disabled={user?.role !== "admin"}
                  >
                    <option value="draft">Borrador</option>
                    <option value="pending">Pendiente</option>
                    <option value="published">Publicado</option>
                  </select>
                  {user?.role !== "admin" && (
                    <p className="mt-1 text-[10px] text-muted-foreground italic">
                      Solo administradores pueden cambiar el estado manualmente.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Nivel</label>
                  <select
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={editingCourse.level || "Intermedio"}
                    onChange={(event) => setEditingCourse({ ...editingCourse, level: event.target.value as "Principiante" | "Intermedio" | "Avanzado" })}
                  >
                    <option value="Principiante">Principiante</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Avanzado">Avanzado</option>
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Otros monitores (usernames separados por coma)</label>
                  <input
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={editingCourse.coMonitors || ""}
                    onChange={(event) => setEditingCourse({ ...editingCourse, coMonitors: event.target.value })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Qué aprenderás (uno por línea)</label>
                  <textarea
                    className="mt-2 min-h-24 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={(editingCourse.whatYouWillLearn || []).join("\n")}
                    onChange={(event) => setEditingCourse({
                      ...editingCourse,
                      whatYouWillLearn: event.target.value.split("\n"),
                    })}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Habilidades (separadas por coma)</label>
                  <input
                    className="mt-2 w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
                    value={(editingCourse.skills || []).join(",")}
                    onChange={(event) => setEditingCourse({
                      ...editingCourse,
                      skills: event.target.value.split(","),
                    })}
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 xl:grid-cols-[280px_1fr_1.2fr]">
              <aside className="rounded-2xl border border-border/30 bg-background/35 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Clases</h3>
                  <Button size="sm" variant="outline" className="h-8 gap-1" onClick={addClassToCourse}>
                    <Plus className="h-3.5 w-3.5" /> Clase
                  </Button>
                </div>
                <div className="space-y-2">
                  {editingCourse.classes.map((courseClass) => (
                    <div
                      key={courseClass.id}
                      className={`rounded-lg border p-2 ${selectedClassID === courseClass.id ? "border-primary/60 bg-primary/10" : "border-border/35 bg-background/45"}`}
                    >
                      <button
                        className="w-full text-left"
                        onClick={() => {
                          setSelectedClassID(courseClass.id);
                          setSelectedActivityID(courseClass.activities[0]?.id || "");
                        }}
                      >
                        <p className="text-sm font-medium text-foreground">{courseClass.title || "Clase sin titulo"}</p>
                        <p className="text-xs text-muted-foreground">{courseClass.activities.length} actividades</p>
                      </button>
                      <Button
                        size="sm"
                        variant="ghost"
                        className="mt-1 h-7 px-2 text-destructive"
                        onClick={() => removeClassFromCourse(courseClass.id)}
                      >
                        <Trash2 className="mr-1 h-3.5 w-3.5" /> Borrar
                      </Button>
                    </div>
                  ))}
                </div>
              </aside>

              <section className="rounded-2xl border border-border/30 bg-background/35 p-4">
                <h3 className="mb-3 text-sm font-semibold text-foreground">Detalle de clase</h3>
                {editingClass ? (
                  <>
                    <div className="space-y-3">
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Titulo</label>
                        <input
                          className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                          value={editingClass.title}
                          onChange={(event) => patchSelectedClass({ title: event.target.value })}
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-semibold text-muted-foreground">Resumen</label>
                        <textarea
                          className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                          value={editingClass.summary}
                          onChange={(event) => patchSelectedClass({ summary: event.target.value })}
                        />
                      </div>
                    </div>

                    <div className="mt-4 border-t border-border/30 pt-3">
                      <div className="mb-2 flex items-center justify-between">
                        <p className="text-xs font-semibold text-muted-foreground">Actividades</p>
                        <select
                          className="rounded-lg border border-border/35 bg-background/70 px-2 py-1 text-xs"
                          onChange={(event) => {
                            if (!event.target.value) {
                              return;
                            }
                            addActivityToClass(editingClass.id, event.target.value as ActivityType);
                            event.target.value = "";
                          }}
                          defaultValue=""
                        >
                          <option value="" disabled>Agregar actividad...</option>
                          {allowedTypesByTier(editingCourse.tier).map((type) => (
                            <option key={type} value={type}>{activityTypeLabel[type]}</option>
                          ))}
                        </select>
                      </div>

                      <div className="space-y-2">
                        {editingClass.activities.map((activity) => (
                          <div
                            key={activity.id}
                            className={`rounded-lg border p-2 ${selectedActivityID === activity.id ? "border-primary/60 bg-primary/10" : "border-border/35 bg-background/45"}`}
                          >
                            <button className="w-full text-left" onClick={() => setSelectedActivityID(activity.id)}>
                              <p className="text-sm font-medium text-foreground">{activity.title || "Actividad"}</p>
                              <p className="text-xs text-muted-foreground">{activityTypeLabel[activity.type]}</p>
                            </button>
                            <Button
                              size="sm"
                              variant="ghost"
                              className="mt-1 h-7 px-2 text-destructive"
                              onClick={() => removeActivityFromClass(editingClass.id, activity.id)}
                            >
                              <Trash2 className="mr-1 h-3.5 w-3.5" /> Borrar
                            </Button>
                          </div>
                        ))}
                      </div>
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">Selecciona una clase para editar.</p>
                )}
              </section>

              <section className="rounded-2xl border border-border/30 bg-background/35 p-4">
                <h3 className="mb-3 text-sm font-semibold text-foreground">Detalle de actividad</h3>
                <p className="text-sm text-muted-foreground">Selecciona una actividad para editarla en pantalla completa.</p>
                <Dialog open={!!editingActivity} onOpenChange={(open) => { if (!open) setSelectedActivityID(""); }}>
                  <DialogContent className="max-w-5xl max-h-[90vh] overflow-y-auto bg-background/95 border-border/50">
                    <DialogHeader>
                      <DialogTitle>Editor de actividad</DialogTitle>
                      <DialogDescription className="sr-only">Editor para modificar los detalles de la actividad.</DialogDescription>
                    </DialogHeader>
                    {editingActivity ? (
                      <div className="space-y-4 pb-10">
                        <div className="grid grid-cols-2 gap-4">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Titulo</label>
                            <input
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.title}
                              onChange={(event) => patchSelectedActivity({ title: event.target.value })}
                            />
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Tiempo estimado (minutos)</label>
                            <input
                              type="number"
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.estimatedMinutes || 10}
                              onChange={(event) => patchSelectedActivity({ estimatedMinutes: parseInt(event.target.value, 10) || 10 })}
                            />
                          </div>
                        </div>

                        <div>
                      <label className="block text-xs font-semibold text-muted-foreground">Tipo</label>
                      <select
                        className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                        value={editingActivity.type}
                        onChange={(event) => patchSelectedActivity({ type: event.target.value as ActivityType })}
                      >
                        {allowedTypesByTier(editingCourse.tier).map((type) => (
                          <option key={type} value={type}>{activityTypeLabel[type]}</option>
                        ))}
                      </select>
                    </div>

                    {(editingActivity.type === "reading" || editingActivity.type === "short_answer" || editingActivity.type === "fill_blank") ? (
                      <>
                        {editingActivity.type === "reading" ? (
                          <div className="space-y-3">
                            <p className="text-xs text-muted-foreground">
                              En lectura base solo se maneja contenido Markdown: fuente .md y vista previa.
                            </p>
                            <div className="grid gap-3 xl:grid-cols-2">
                              <div>
                                <label className="block text-xs font-semibold text-muted-foreground">Fuente .md</label>
                                <div className="mt-1 overflow-hidden rounded-xl border border-border/35">
                                  <Editor
                                    height="280px"
                                    language="markdown"
                                    value={editingActivity.readingContent}
                                    onChange={(value) => patchSelectedActivity({ readingContent: value || "" })}
                                    theme="vs-dark"
                                    options={{
                                      minimap: { enabled: false },
                                      lineNumbers: "on",
                                      automaticLayout: true,
                                      scrollBeyondLastLine: false,
                                      wordWrap: "on",
                                      fontSize: 14,
                                      tabSize: 2,
                                      fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace",
                                      padding: { top: 10, bottom: 10 },
                                    }}
                                  />
                                </div>
                              </div>

                              <div>
                                <label className="block text-xs font-semibold text-muted-foreground">Previsualizacion</label>
                                <div className="mt-1 min-h-[280px] rounded-xl border border-border/35 bg-slate-950/70 p-4">
                                  {readingPreviewBlocks.length > 0 ? (
                                    <div className="space-y-3 text-sm text-slate-100">
                                      {readingPreviewBlocks.map((block, idx) => {
                                        if (block.type === "h1") {
                                          return <h1 key={`md-${idx}`} className="text-2xl font-bold text-slate-50">{block.text}</h1>;
                                        }
                                        if (block.type === "h2") {
                                          return <h2 key={`md-${idx}`} className="text-xl font-semibold text-slate-100">{block.text}</h2>;
                                        }
                                        if (block.type === "h3") {
                                          return <h3 key={`md-${idx}`} className="text-base font-semibold text-slate-100">{block.text}</h3>;
                                        }
                                        if (block.type === "ul") {
                                          return (
                                            <ul key={`md-${idx}`} className="list-disc space-y-1 pl-5 text-slate-200">
                                              {(block.items || []).map((item, itemIndex) => (
                                                <li key={`md-${idx}-item-${itemIndex}`}>{item}</li>
                                              ))}
                                            </ul>
                                          );
                                        }
                                        if (block.type === "code") {
                                          return (
                                            <pre key={`md-${idx}`} className="overflow-x-auto rounded-lg border border-slate-700 bg-slate-900 p-3 font-mono text-xs text-sky-200">
                                              {block.text}
                                            </pre>
                                          );
                                        }
                                        return <p key={`md-${idx}`} className="leading-relaxed text-slate-200">{block.text}</p>;
                                      })}
                                    </div>
                                  ) : (
                                    <p className="text-xs text-slate-400">Escribe contenido .md para ver la previsualizacion.</p>
                                  )}
                                </div>
                              </div>
                            </div>
                          </div>
                        ) : null}
                        {editingActivity.type === "short_answer" || editingActivity.type === "fill_blank" ? (
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                            <textarea
                              className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.prompt}
                              onChange={(event) => patchSelectedActivity({ prompt: event.target.value })}
                            />
                          </div>
                        ) : null}
                        {editingActivity.type === "fill_blank" ? (
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Respuesta correcta</label>
                            <input
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.blankAnswer}
                              onChange={(event) => patchSelectedActivity({ blankAnswer: event.target.value })}
                            />
                          </div>
                        ) : null}
                        {editingActivity.type === "short_answer" ? (
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Respuesta esperada</label>
                            <input
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.shortAnswer}
                              onChange={(event) => patchSelectedActivity({ shortAnswer: event.target.value })}
                            />
                          </div>
                        ) : null}
                      </>
                    ) : null}

                    {editingActivity.type === "mcq" ? (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Pregunta</label>
                          <textarea
                            className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                            value={editingActivity.prompt}
                            onChange={(event) => patchSelectedActivity({ prompt: event.target.value })}
                          />
                        </div>
                        <div className="space-y-2">
                          {editingActivity.options.map((option, idx) => (
                            <div key={`${editingActivity.id}-opt-${idx}`} className="flex items-center gap-2">
                              <input
                                className="flex-1 rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                                value={option}
                                onChange={(event) => {
                                  const next = [...editingActivity.options];
                                  next[idx] = event.target.value;
                                  patchSelectedActivity({ options: next });
                                }}
                              />
                              <Button
                                variant="outline"
                                size="sm"
                                className="text-destructive hover:bg-destructive/10"
                                onClick={() => {
                                  const nextOptions = editingActivity.options.filter((_, optionIndex) => optionIndex !== idx);
                                  const nextCorrectIndexes = editingActivity.correctIndexes
                                    .filter((item) => item !== idx)
                                    .map((item) => (item > idx ? item - 1 : item));
                                  patchSelectedActivity({
                                    options: nextOptions,
                                    correctIndexes: nextCorrectIndexes,
                                    correctIndex: nextCorrectIndexes[0] ?? 0,
                                  });
                                }}
                              >
                                Quitar
                              </Button>
                            </div>
                          ))}
                          <div>
                            <p className="mb-2 text-xs font-semibold text-muted-foreground">Selecciona el/los enunciados correctos</p>
                            <div className="space-y-2">
                              {editingActivity.options.map((option, idx) => {
                                const selected = editingActivity.correctIndexes.includes(idx);
                                return (
                                  <button
                                    key={`${editingActivity.id}-correct-${idx}`}
                                    type="button"
                                    className={`w-full rounded-lg border px-3 py-2 text-left text-sm transition ${selected ? "border-primary/70 bg-primary/20 text-foreground" : "border-border/35 bg-background/60 text-muted-foreground hover:border-primary/40"}`}
                                    onClick={() => {
                                      const nextCorrectIndexes = selected
                                        ? editingActivity.correctIndexes.filter((item) => item !== idx)
                                        : [...editingActivity.correctIndexes, idx].sort((a, b) => a - b);
                                      patchSelectedActivity({
                                        correctIndexes: nextCorrectIndexes,
                                        correctIndex: nextCorrectIndexes[0] ?? 0,
                                      });
                                    }}
                                  >
                                    {option.trim() || `Opcion ${idx + 1}`}
                                  </button>
                                );
                              })}
                            </div>
                          </div>
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => patchSelectedActivity({ options: [...editingActivity.options, ""] })}
                          >
                            <Plus className="mr-1 h-3.5 w-3.5" /> Opcion
                          </Button>
                        </div>
                      </>
                    ) : null}

                    {editingActivity.type === "true_false" ? (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                          <textarea
                            className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                            value={editingActivity.prompt}
                            onChange={(event) => patchSelectedActivity({ prompt: event.target.value })}
                          />
                        </div>
                        <div className="flex gap-2">
                          <Button
                            variant={editingActivity.trueFalseAnswer ? "default" : "outline"}
                            size="sm"
                            onClick={() => patchSelectedActivity({ trueFalseAnswer: true })}
                          >
                            Verdadero
                          </Button>
                          <Button
                            variant={!editingActivity.trueFalseAnswer ? "default" : "outline"}
                            size="sm"
                            onClick={() => patchSelectedActivity({ trueFalseAnswer: false })}
                          >
                            Falso
                          </Button>
                        </div>
                      </>
                    ) : null}

                    {editingActivity.type === "output_prediction" ? (
                      <>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Codigo</label>
                          <Editor
                            height="280px"
                            language={monacoLangFromCodeLanguage(editingActivity.language)}
                            value={editingActivity.predictionCode}
                            onChange={(value) => patchSelectedActivity({ predictionCode: value || "" })}
                            theme="vs-dark"
                            options={{
                              minimap: { enabled: false },
                              lineNumbers: "on",
                              automaticLayout: true,
                              scrollBeyondLastLine: false,
                              wordWrap: "on",
                              fontSize: 14,
                              tabSize: 2,
                              fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace",
                              padding: { top: 10, bottom: 10 },
                            }}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Salida esperada</label>
                          <textarea
                            className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm font-mono"
                            value={editingActivity.predictionOutput}
                            onChange={(event) => patchSelectedActivity({ predictionOutput: event.target.value })}
                          />
                        </div>
                      </>
                    ) : null}

                    {editingActivity.type === "matching" ? (
                      <>
                        <div className="space-y-2">
                          {editingActivity.matchingPairs.map((pair, idx) => (
                            <div key={pair.id} className="grid grid-cols-2 gap-2">
                              <input
                                className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                                placeholder={`Izquierda ${idx + 1}`}
                                value={pair.left}
                                onChange={(event) => {
                                  const next = editingActivity.matchingPairs.map((item) => (
                                    item.id === pair.id ? { ...item, left: event.target.value } : item
                                  ));
                                  patchSelectedActivity({ matchingPairs: next });
                                }}
                              />
                              <input
                                className="rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                                placeholder={`Derecha ${idx + 1}`}
                                value={pair.right}
                                onChange={(event) => {
                                  const next = editingActivity.matchingPairs.map((item) => (
                                    item.id === pair.id ? { ...item, right: event.target.value } : item
                                  ));
                                  patchSelectedActivity({ matchingPairs: next });
                                }}
                              />
                            </div>
                          ))}
                        </div>
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => patchSelectedActivity({
                            matchingPairs: [...editingActivity.matchingPairs, { id: `pair-${nowID()}`, left: "", right: "" }],
                          })}
                        >
                          <Plus className="mr-1 h-3.5 w-3.5" /> Par
                        </Button>
                      </>
                    ) : null}

                    {(editingActivity.type === "code" || editingActivity.type === "lab") ? (
                      <>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Lenguaje</label>
                            <select
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.language}
                              onChange={(event) => patchSelectedActivity({ language: event.target.value as CodeLanguage })}
                            >
                              <option value="python">Python</option>
                              <option value="c">C</option>
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Salida esperada (opcional)</label>
                            <input
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.expectedOutput}
                              onChange={(event) => patchSelectedActivity({ expectedOutput: event.target.value })}
                            />
                          </div>
                        </div>
                        <div className="grid gap-3 md:grid-cols-2">
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Perfil de runtime</label>
                            <select
                              className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                              value={editingActivity.runtimeProfile}
                              onChange={(event) => {
                                const runtimeProfile = event.target.value as RuntimeProfile;
                                const flags = profileFlagsByRuntime[runtimeProfile];
                                patchSelectedActivity({
                                  runtimeProfile,
                                  requiresPosix: flags.requiresPosix,
                                  requiresLibraries: flags.requiresLibraries,
                                });
                              }}
                            >
                              {Object.entries(runtimeProfileLabel).map(([value, label]) => (
                                <option key={value} value={value}>{label}</option>
                              ))}
                            </select>
                          </div>
                          <div>
                            <label className="block text-xs font-semibold text-muted-foreground">Ajustes finos</label>
                            <div className="mt-1 flex gap-2">
                              <Button
                                type="button"
                                variant={editingActivity.requiresPosix ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  const nextRequiresPosix = !editingActivity.requiresPosix;
                                  const runtimeProfile = deriveRuntimeProfile(nextRequiresPosix, editingActivity.requiresLibraries);
                                  patchSelectedActivity({
                                    requiresPosix: nextRequiresPosix,
                                    runtimeProfile,
                                  });
                                }}
                              >
                                POSIX
                              </Button>
                              <Button
                                type="button"
                                variant={editingActivity.requiresLibraries ? "default" : "outline"}
                                size="sm"
                                onClick={() => {
                                  const nextRequiresLibraries = !editingActivity.requiresLibraries;
                                  const runtimeProfile = deriveRuntimeProfile(editingActivity.requiresPosix, nextRequiresLibraries);
                                  patchSelectedActivity({
                                    requiresLibraries: nextRequiresLibraries,
                                    runtimeProfile,
                                  });
                                }}
                              >
                                Librerias
                              </Button>
                            </div>
                          </div>
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Enunciado</label>
                          <textarea
                            className="mt-1 min-h-20 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                            value={editingActivity.prompt}
                            onChange={(event) => patchSelectedActivity({ prompt: event.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Codigo inicial</label>
                          <div className="mt-1 overflow-hidden rounded-xl border border-border/35">
                            <Editor
                              height="320px"
                              language={monacoLangFromCodeLanguage(editingActivity.language)}
                              value={editingActivity.starterCode}
                              onChange={(value) => patchSelectedActivity({ starterCode: value || "" })}
                              theme="vs-dark"
                              options={{
                                minimap: { enabled: false },
                                lineNumbers: "on",
                                automaticLayout: true,
                                scrollBeyondLastLine: false,
                                tabSize: 2,
                                wordWrap: "off",
                                fontSize: 15,
                                fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace",
                                fontLigatures: true,
                                padding: { top: 12, bottom: 12 },
                              }}
                            />
                          </div>
                          <p className="mt-2 text-xs text-muted-foreground">
                            Vista estilo VSCode para que monitores/profesores editen igual que el estudiante.
                          </p>
                        </div>
                        <div>
                          <div className="mb-2 flex items-center justify-between">
                            <label className="text-xs font-semibold text-muted-foreground">Pruebas automaticas</label>
                            <Button
                              variant="outline"
                              size="sm"
                              onClick={() => patchSelectedActivity({
                                testCases: [...editingActivity.testCases, { id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }],
                              })}
                            >
                              <Plus className="mr-1 h-3.5 w-3.5" /> Prueba
                            </Button>
                          </div>
                          <div className="space-y-2">
                            {editingActivity.testCases.map((testCase) => (
                              <div key={testCase.id} className="rounded-xl border border-border/35 bg-background/60 p-3">
                                <div className="grid gap-2 md:grid-cols-2">
                                  <textarea
                                    className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono"
                                    placeholder="stdin / input"
                                    value={testCase.input}
                                    onChange={(event) => {
                                      const next = editingActivity.testCases.map((item) => (
                                        item.id === testCase.id ? { ...item, input: event.target.value } : item
                                      ));
                                      patchSelectedActivity({ testCases: next });
                                    }}
                                  />
                                  <textarea
                                    className="min-h-16 rounded-lg border border-border/35 bg-background/70 px-2 py-1.5 text-xs font-mono"
                                    placeholder="stdout esperado"
                                    value={testCase.expectedOutput}
                                    onChange={(event) => {
                                      const next = editingActivity.testCases.map((item) => (
                                        item.id === testCase.id ? { ...item, expectedOutput: event.target.value } : item
                                      ));
                                      patchSelectedActivity({ testCases: next });
                                    }}
                                  />
                                </div>
                                <div className="mt-2 flex items-center justify-between">
                                  <label className="inline-flex items-center gap-2 text-xs text-muted-foreground">
                                    <input
                                      type="checkbox"
                                      checked={testCase.hidden}
                                      onChange={(event) => {
                                        const next = editingActivity.testCases.map((item) => (
                                          item.id === testCase.id ? { ...item, hidden: event.target.checked } : item
                                        ));
                                        patchSelectedActivity({ testCases: next });
                                      }}
                                    />
                                    Oculta para el estudiante
                                  </label>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7 px-2 text-destructive"
                                    onClick={() => patchSelectedActivity({
                                      testCases: editingActivity.testCases.filter((item) => item.id !== testCase.id),
                                    })}
                                  >
                                    <Trash2 className="h-3.5 w-3.5" />
                                  </Button>
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>
                      </>
                    ) : null}

                    {editingActivity.type === "video" ? (
                      <>
                        <div className="rounded-xl border border-border/30 bg-background/45 p-3 text-xs text-muted-foreground">
                          {editingCourse.tier === "pro"
                            ? (bunnyConnected
                              ? "Conexion Bunny detectada. Puedes cargar ID/video URL generado por tu backend de subida."
                              : "Curso guiado: falta configurar credenciales Bunny en variables VITE para habilitar subida real.")
                            : "Los videos se recomiendan en cursos guiados."}
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">Bunny Video ID</label>
                          <input
                            className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                            value={editingActivity.bunnyVideoId}
                            onChange={(event) => patchSelectedActivity({ bunnyVideoId: event.target.value })}
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-muted-foreground">URL del video</label>
                          <input
                            className="mt-1 w-full rounded-xl border border-border/35 bg-background/70 px-3 py-2 text-sm"
                            value={editingActivity.videoUrl}
                            onChange={(event) => patchSelectedActivity({ videoUrl: event.target.value })}
                          />
                        </div>
                        <Button variant="outline" className="gap-2" disabled={!bunnyConnected}>
                          <Video className="h-4 w-4" /> Subir a Bunny (proximo paso backend)
                        </Button>
                      </>
                    ) : null}
                      </div>
                    ) : null}
                  </DialogContent>
                </Dialog>
              </section>
            </div>
          </section>
        ) : null}
      </main>
    </div>
  );
};

const ContentManagementSkeleton = () => {
  return (
    <div className="space-y-4">
      <Skeleton className="h-10 w-44 rounded-md" />
      <Skeleton className="h-4 w-80 max-w-full rounded-md" />
      <div className="rounded-2xl border border-border/30 bg-background/35 p-5">
        <Skeleton className="h-10 w-72 rounded-md" />
      </div>
    </div>
  );
};

const ContentManagementListSkeleton = () => {
  return (
    <div className="grid gap-4">
      {Array.from({ length: 4 }).map((_, index) => (
        <article key={index} className="rounded-2xl border border-border/30 bg-background/35 p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
            <div className="flex-1 space-y-2">
              <Skeleton className="h-5 w-52 rounded-md" />
              <Skeleton className="h-4 w-72 rounded-md" />
              <div className="flex flex-wrap gap-2 pt-2">
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
                <Skeleton className="h-5 w-16 rounded-full" />
              </div>
            </div>
            <Skeleton className="h-9 w-28 rounded-md" />
          </div>
        </article>
      ))}
    </div>
  );
};

export default ContentManagement;
