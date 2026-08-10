import { useEffect, useMemo, useRef, useState } from "react";
import { csrfHeaders } from "@/lib/csrf";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  BookMarked,
  Clock,
  Download,
  Edit,
  Eye,
  GraduationCap,
  GripVertical,
  Hourglass,
  Loader2,
  Plus,
  Save,
  Send,
  Trash2,
  Upload,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { getCSRFToken } from "@/lib/csrf";
import { TagInput } from "@/components/forms/TagInput";
import { MonitorMultiSelect } from "@/components/forms/MonitorMultiSelect";
import { ClassEditor } from "@/components/forms/ClassEditor";
import { StyledSelect } from "@/components/ui/StyledSelect";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { validateCourseJSON } from "@/lib/courseJsonValidator";
import {
  DndContext,
  closestCenter,
  KeyboardSensor,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  arrayMove,
  SortableContext,
  sortableKeyboardCoordinates,
  useSortable,
  verticalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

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
  | "video"
  | "exam"
  | "project";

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

type ExamQuestion = {
  id: string;
  statement: string;
  options: string[];
  correctIndex: number;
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
  examMode?: "mcq" | "code";
  examQuestions?: ExamQuestion[];
  libraries?: string[];
  explicitExplanation: string;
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
  domain: string;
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
  domain: string;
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
const buildCourseID = (title: string, domain: string) => `${domain}-${slugify(title) || "curso"}-${randomSuffix()}`;

const downloadCourse = (course: CourseDraft) => {
  const json = JSON.stringify(course, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slugify(course.title) || "curso"}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
};

const monacoLangFromCodeLanguage = (language: CodeLanguage): "python" | "c" => (
  language === "c" ? "c" : "python"
);

const normalizeCodeLanguage = (language: string): CodeLanguage => {
  const normalized = language.toLowerCase();
  return normalized === "c" || normalized === "cpp" || normalized === "c++" ? "c" : "python";
};

// Rocky emits readingContent / statement as string[] — join them into a plain string so .replace() never crashes.
const normalizeReadingContent = (value: unknown): string => {
  if (typeof value === "string") return value;
  if (Array.isArray(value)) return (value as unknown[]).map(String).join("\n\n");
  return "";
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

const parseMarkdownPreviewBlocks = (markdown?: string): Array<{ type: "h1" | "h2" | "h3" | "p" | "ul" | "code"; text?: string; items?: string[]; lang?: string }> => {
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
      const lang = trimmed.replace(/^```\s*/, "").trim() || undefined;
      const codeLines: string[] = [];
      index += 1;
      while (index < lines.length && !lines[index].trim().startsWith("```")) {
        codeLines.push(lines[index]);
        index += 1;
      }
      blocks.push({ type: "code", text: codeLines.join("\n"), lang });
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
  title: type === "exam" ? "Nuevo examen" : type === "project" ? "Nuevo proyecto" : "Actividad nueva",
  type,
  prompt: "",
  estimatedMinutes: type === "exam" ? 60 : type === "project" ? 120 : 10,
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
  testCases: type === "code" || type === "lab" || (type === "exam") ? [{ id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }] : [],
  bunnyVideoId: "",
  videoUrl: "",
  examMode: type === "exam" ? "mcq" : undefined,
  examQuestions: type === "exam" ? [{ id: `eq-${nowID()}`, statement: "", options: ["", "", "", ""], correctIndex: 0 }] : undefined,
});

const emptyClass = (): ClassDraft => ({
  id: `class-${nowID()}`,
  title: "Nueva clase",
  summary: "",
  activities: [emptyActivity("reading")],
});

const activityTypeLabel: Record<ActivityType, string> = {
  reading: "Lectura",
  mcq: "Pregunta",
  true_false: "Verdadero/Falso",
  fill_blank: "Fill in",
  short_answer: "Respuesta corta",
  output_prediction: "Prediccion de salida",
  matching: "Emparejar",
  code: "Codigo",
  lab: "Laboratorio",
  video: "Video",
  exam: "Examen",
  project: "Proyecto",
};

const allowedTypesByTier = (tier: TierType): ActivityType[] => {
  if (tier === "pro") {
    return ["reading", "video", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab", "exam", "project"];
  }
  return ["reading", "mcq", "true_false", "fill_blank", "short_answer", "output_prediction", "matching", "code", "lab"];
};



const recalculateCourseMetrics = (course: CourseDraft): CourseDraft => {
  let totalMinutes = 0;
  let xp = 0;

  const normalized = {
    ...course,
    classes: course.classes.map((courseClass) => ({
      ...courseClass,
      activities: courseClass.activities.map((activity) => {
        totalMinutes += Number(activity.estimatedMinutes) || 10;

        switch (activity.type) {
          case "reading": xp += 10; break;
          case "mcq": case "matching": xp += 20; break;
          case "video": xp += 15; break;
          case "code": xp += 30; break;
          case "lab": xp += 40; break;
            case "exam": xp += 50; break;
          case "project": xp += 80; break;
          default: xp += 10;
        }
        return activity;
      }),
    })),
  };

  normalized.estimatedHours = Math.round((totalMinutes / 60) * 10) / 10;
  if (xp > 0) xp += 100; // course completion bonus only if the course has activities
  normalized.completionXP = xp;

  return normalized;
};

const normalizeStoredCourses = (courses: CourseDraft[]): CourseDraft[] => courses.map((course) => recalculateCourseMetrics({
  ...course,
  classes: course.classes.map((courseClass) => ({
    ...courseClass,
    activities: courseClass.activities.map((activity, actIdx) => {
      const language = normalizeCodeLanguage(activity.language || "python");
      const rawOptions = Array.isArray(activity.options) ? activity.options : [];
      const resolvedCorrectIndexes = Array.isArray(activity.correctIndexes)
        ? activity.correctIndexes.filter((idx) => idx >= 0 && idx < (rawOptions.length || 0))
        : [];
      const fallbackIndexes = typeof activity.correctIndex === "number" ? [activity.correctIndex] : [0];
      const correctIndexes = (resolvedCorrectIndexes.length > 0 ? resolvedCorrectIndexes : fallbackIndexes)
        .filter((idx) => idx >= 0 && idx < (rawOptions.length || 0));

      const requiresPosix = Boolean(activity.requiresPosix);
      const requiresLibraries = Boolean(activity.requiresLibraries);
      const runtimeProfile = activity.runtimeProfile || deriveRuntimeProfile(requiresPosix, requiresLibraries);

      // Ensure array fields are never undefined (Rocky often omits them)
      const testCases = Array.isArray(activity.testCases)
        ? activity.testCases
        : [{ id: `case-${courseClass.id}-${actIdx}-0`, input: "", expectedOutput: "", hidden: false }];
      const matchingPairs = Array.isArray(activity.matchingPairs)
        ? activity.matchingPairs
        : [{ id: `pair-0`, left: "", right: "" }, { id: `pair-1`, left: "", right: "" }];
      const examQuestions = Array.isArray(activity.examQuestions) ? activity.examQuestions : [];

      const statementText = normalizeReadingContent(activity.statement);
      return {
        ...activity,
        // Generate a stable unique ID if Rocky didn't provide one
        id: activity.id || `act-${courseClass.id}-${actIdx}`,
        language,
        runtimeProfile,
        requiresPosix,
        requiresLibraries,
        options: rawOptions.length >= 2 ? rawOptions : ["", ""],
        correctIndexes: correctIndexes.length > 0 ? correctIndexes : [0],
        correctIndex: correctIndexes[0] ?? 0,
        optionExplanations: Array.isArray(activity.optionExplanations) ? activity.optionExplanations : [],
        explicitExplanation: activity.explicitExplanation ?? "",
        testCases,
        matchingPairs,
        examQuestions,
        starterCode: activity.starterCode ?? "",
        expectedOutput: activity.expectedOutput ?? "",
        prompt: activity.prompt || statementText || "",
        blankAnswer: activity.blankAnswer ?? "",
        shortAnswer: activity.shortAnswer ?? "",
        predictionCode: activity.predictionCode ?? "",
        predictionOutput: activity.predictionOutput ?? "",
        trueFalseAnswer: activity.trueFalseAnswer ?? true,
        bunnyVideoId: activity.bunnyVideoId ?? "",
        videoUrl: activity.videoUrl ?? "",
        // Normalize: Rocky may emit these as string[] instead of string
        readingContent: normalizeReadingContent(activity.readingContent),
        statement: statementText,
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
  const token = getCSRFToken();
  const res = await fetch(`${API_URL}/instructor/content/catalog`, {
    method: "PUT",
    credentials: "include",
    headers: { "Content-Type": "application/json", ...(token ? { "X-CSRF-Token": token } : {}) },
    body: JSON.stringify(courses),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
};

// ─── SortableClassItem (DnD) ──────────────────────────────────────────────

function SortableClassItem({
  courseClass,
  isSelected,
  onSelect,
  onEdit,
  onDelete,
}: {
  courseClass: ClassDraft;
  isSelected: boolean;
  onSelect: () => void;
  onEdit: () => void;
  onDelete: () => void;
}) {
  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: courseClass.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.4 : 1,
    zIndex: isDragging ? 50 : undefined,
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`rounded-lg border p-2 flex items-start gap-2 ${
        isSelected
          ? "border-primary/60 bg-primary/10"
          : "border-border/35 bg-background/45"
      }`}
    >
      <button
        className="mt-1 cursor-grab active:cursor-grabbing text-muted-foreground/50 hover:text-muted-foreground shrink-0"
        {...attributes}
        {...listeners}
      >
        <GripVertical className="h-4 w-4" />
      </button>
      <div className="flex-1 min-w-0">
        <button
          className="w-full text-left"
          onClick={() => {
            onSelect();
            onEdit();
          }}
        >
          <p className="text-sm font-medium text-foreground hover:text-primary transition-colors truncate">
            {courseClass.title || "Clase sin titulo"}
          </p>
          <p className="text-xs text-muted-foreground">
            {courseClass.activities.length} actividades
          </p>
        </button>
        <div className="mt-2 flex gap-1">
          <Button
            size="sm"
            variant="secondary"
            className="h-7 px-2 text-xs"
            onClick={onEdit}
          >
            <Edit className="mr-1 h-3 w-3" /> Editar
          </Button>
          <Button
            size="sm"
            variant="ghost"
            className="h-7 px-2 text-destructive"
            onClick={onDelete}
          >
            <Trash2 className="mr-1 h-3.5 w-3.5" /> Borrar
          </Button>
        </div>
      </div>
    </div>
  );
}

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
  const [classEditOpen, setClassEditOpen] = useState(false);
  const [courseError, setCourseError] = useState("");
  const [courseSuccess, setCourseSuccess] = useState("");
  const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
  const [learningPaths, setLearningPaths] = useState<{ id: string; domain: string; title: string }[]>([]);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const replaceFileRef = useRef<HTMLInputElement | null>(null);
  const [importErrors, setImportErrors] = useState<string[] | null>(null);
  const [importing, setImporting] = useState(false);

  const refreshCatalog = async () => {
    const loaded = await readRemoteCourses();
    if (loaded && loaded.length > 0) {
      setCourses(loaded);
      // Auto-refresh the currently editing course if it's open
      setEditingCourse((current) => {
        if (!current) return null;
        const updatedCourse = loaded.find(c => c.id === current.id);
        return updatedCourse ? { ...updatedCourse } : current;
      });
    }
    // Also refresh learning paths in case new ones were created
    fetch(`${API_URL}/learning-paths?limit=100`)
      .then((r) => r.ok ? r.json() : null)
      .then((data) => {
        if (data?.items) setLearningPaths(data.items);
      })
      .catch(() => {});
  };

  useEffect(() => {
    const handler = () => { void refreshCatalog(); };
    window.addEventListener("catalog-updated", handler);
    return () => window.removeEventListener("catalog-updated", handler);
  }, []);
  const uniqueLearningPaths = learningPaths
    .sort((a, b) => {
      // Prefer branch-level LPs (shorter IDs like "lp-compilers") over course-specific ones
      return a.id.length - b.id.length;
    })
    .filter((lp, i, arr) => arr.findIndex((p) => p.domain === lp.domain) === i);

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
        fetch(`${API_URL}/learning-paths?limit=100`)
          .then((r) => r.ok ? r.json() : null)
          .then((data) => {
            if (data?.items) setLearningPaths(data.items);
          })
          .catch(() => {});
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
        level: "Intermedio",
        classes: [emptyClass()],
      };

      const next = [...courses, created];
      setCourses(next);

      try {
        if (catalogReady) await persistCourses(next);
        setCourseSuccess(`Curso "${created.title}" creado.`);
      } catch {
        setCourseError("No se pudo guardar el curso en el servidor. Revisa tu conexion.");
        return;
      }

      setNewCourse({ title: "", subtitle: "", videoUrl: "", domain: "compilers", tier: "base" });
      setTab("courses");
    } finally {
      setSavingCourse(false);
    }
  };

  const handleDeleteCourse = async () => {
    if (!deleteConfirm) return;
    const courseID = deleteConfirm;
    setDeleteConfirm(null);
    const previous = courses;
    const next = courses.filter((item) => item.id !== courseID);
    setCourses(next);
    try {
      if (catalogReady) await persistCourses(next);
      setCourseSuccess("Curso eliminado.");
    } catch {
      setCourseError("No se pudo eliminar el curso. Revisa tu conexion.");
      setCourses(previous);
    }
  };

  const openCourseEditor = (course: CourseDraft) => {
    setCourseError("");
    setCourseSuccess("");
    const copy = normalizeStoredCourses([JSON.parse(JSON.stringify(course)) as CourseDraft])[0];
    setEditingCourse(copy);
    setSelectedClassID(copy.classes[0]?.id || "");
    setSelectedActivityID("");
    setClassEditOpen(false);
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
      const normalizedWithCleanActivities = {
        ...editingCourse,
        classes: editingCourse.classes.map((courseClass) => ({
          ...courseClass,
          activities: courseClass.activities.map((activity) => {
            // Normalize readingContent/statement: Rocky may emit these as string[]
            const readingContent = normalizeReadingContent(activity.readingContent);
            const statement = normalizeReadingContent(activity.statement);

            if (activity.type === "mcq") {
              const options = activity.options.length >= 2 ? activity.options : ["", ""];
              const validIndexes = activity.correctIndexes.filter((idx) => idx >= 0 && idx < options.length);
              const correctIndexes = validIndexes.length > 0 ? validIndexes : [0];
              return {
                ...activity,
                options,
                correctIndexes,
                correctIndex: correctIndexes[0],
                readingContent,
                statement,
              };
            }

            if ((activity.type === "code" || activity.type === "lab") && activity.testCases.length === 0) {
              return {
                ...activity,
                language: normalizeCodeLanguage(activity.language),
                runtimeProfile: deriveRuntimeProfile(activity.requiresPosix, activity.requiresLibraries),
                readingContent,
                statement,
                testCases: [{ id: `case-${nowID()}`, input: "", expectedOutput: "", hidden: false }],
              };
            }

            if (activity.type === "code" || activity.type === "lab") {
              return {
                ...activity,
                language: normalizeCodeLanguage(activity.language),
                runtimeProfile: deriveRuntimeProfile(activity.requiresPosix, activity.requiresLibraries),
                readingContent,
                statement,
              };
            }

            return { ...activity, readingContent, statement };
          }),
        })),
      };

      const normalized = recalculateCourseMetrics(normalizedWithCleanActivities);

      const next = courses.map((item) => (item.id === normalized.id ? normalized : item));
      setCourses(next);
      if (catalogReady) {
        await persistCourses(next);
      }
      const metaToken = getCSRFToken();
      await fetch(`${API_URL}/instructor/courses/${encodeURIComponent(normalized.id)}/metadata`, {
        method: "PUT",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(metaToken ? { "X-CSRF-Token": metaToken } : {}) },
        body: JSON.stringify({
          whatYouWillLearn: normalized.whatYouWillLearn || [],
          skills: normalized.skills || [],
          estimatedDurationHours: normalized.estimatedHours || 0,
          completionXP: normalized.completionXP,
          level: normalized.level || "Intermedio",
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

    // Capture course before saveEditedCourse() sets editingCourse to null
    const course = editingCourse;

    // First save as draft to ensure latest version is in catalog
    await saveEditedCourse();

    setSavingEdit(true);
    try {
      const payload = {
        target: "catalog_course",
        operation: "update",
        entityId: course.id,
        title: `Aprobar curso: ${course.title}`,
        summary: `El monitor @${user?.username} solicita la aprobación del curso "${course.title}" para su publicación en el catálogo.`,
      };
      
      const proposalToken = getCSRFToken();
      const response = await fetch("/api/instructor/proposals", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", ...(proposalToken ? { "X-CSRF-Token": proposalToken } : {}) },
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

  // ─── class DnD ──────────────────────────────────────────────────────────

  const classSensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 6 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  );

  const handleClassDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    updateEditingCourse((course) => {
      const classes = course.classes;
      const oldIndex = classes.findIndex((c) => c.id === active.id);
      const newIndex = classes.findIndex((c) => c.id === over.id);
      if (oldIndex < 0 || newIndex < 0) return course;
      return { ...course, classes: arrayMove(classes, oldIndex, newIndex) };
    });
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
  useEffect(() => { fetch(`${API_URL}/instructor/bunny/status`, { credentials: "include" }).then(r => r.ok && r.json().then((d: { connected?: boolean }) => setBunnyConnected(d.connected || false))).catch(() => {}) }, []);
  const readingPreviewBlocks = editingActivity?.type === "reading"
    ? parseMarkdownPreviewBlocks(editingActivity.readingContent)
    : [];

  const handleImportFile = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (event.target) event.target.value = "";
    setImportErrors(null); setCourseError(""); setCourseSuccess("");
    if (!file) return;
    if (!/\.json$/i.test(file.name)) { setImportErrors(["Solo se aceptan archivos .json."]); return; }
    if (file.size > 4 * 1024 * 1024) { setImportErrors(["El archivo supera los 4MB."]); return; }
    setImporting(true);
    try {
      const text = (await file.text()).replace(new RegExp("^\\uFEFF"), "");
      let parsed: unknown;
      try { parsed = JSON.parse(text); }
      catch (e) { setImportErrors([`JSON invalido: ${e instanceof Error ? e.message : "error de sintaxis"}`]); return; }
      const result = validateCourseJSON(parsed);
      if (!result.ok) { setImportErrors(result.errors); return; }

      let imported = normalizeStoredCourses(result.courses as CourseDraft[]);
      imported = imported.map((c) => ({
        ...c,
        status: "draft",
        createdBy: c.createdBy || user?.username || "unknown",
        createdAt: c.createdAt || new Date().toISOString(),
        level: c.level || "Intermedio",
      }));

      const nextCourses = [...courses];
      const existingIds = new Map<string, number>(); // id → index in nextCourses
      nextCourses.forEach((c, i) => existingIds.set(c.id, i));

      let added = 0;
      let replaced = 0;

      for (const c of imported) {
        if (existingIds.has(c.id)) {
          // Replace existing course with same ID
          const idx = existingIds.get(c.id)!;
          nextCourses[idx] = { ...c, status: nextCourses[idx].status, createdBy: nextCourses[idx].createdBy, createdAt: nextCourses[idx].createdAt };
          replaced++;
        } else {
          nextCourses.push(c);
          existingIds.set(c.id, nextCourses.length - 1);
          added++;
        }
      }

      setCourses(nextCourses);
      if (catalogReady) {
        await persistCourses(nextCourses);
        window.dispatchEvent(new Event("catalog-updated"));
      }

      const parts: string[] = [];
      if (added > 0) parts.push(`${added} curso(s) agregado(s)`);
      if (replaced > 0) parts.push(`${replaced} curso(s) reemplazado(s)`);
      setCourseSuccess(parts.join(", ") + ".");
      setTab("courses");
    } catch {
      setCourseError("No se pudo guardar el catalogo en el servidor. Revisa tu conexion.");
      void refreshCatalog();
    } finally {
      setImporting(false);
    }
  };

  const handleReplaceCourse = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (event.target) event.target.value = "";
    setImportErrors(null); setCourseError(""); setCourseSuccess("");
    if (!file) return;
    if (!/\.json$/i.test(file.name)) { setImportErrors(["Solo se aceptan archivos .json."]); return; }
    if (file.size > 4 * 1024 * 1024) { setImportErrors(["El archivo supera los 4MB."]); return; }
    setImporting(true);
    try {
      const text = (await file.text()).replace(new RegExp("^\\uFEFF"), "");
      let parsed: unknown;
      try { parsed = JSON.parse(text); }
      catch (e) { setImportErrors([`JSON invalido: ${e instanceof Error ? e.message : "error de sintaxis"}`]); return; }
      const result = validateCourseJSON(parsed);
      if (!result.ok) { setImportErrors(result.errors); return; }

      let [replacement] = normalizeStoredCourses(result.courses as CourseDraft[]);
      if (!replacement) { setImportErrors(["El archivo no contiene un curso valido."]); return; }

      // Preserve current course metadata
      replacement = {
        ...replacement,
        id: editingCourse!.id,
        status: editingCourse!.status,
        createdBy: editingCourse!.createdBy,
        createdAt: editingCourse!.createdAt,
      };

      const updated = courses.map((c) => c.id === editingCourse!.id ? replacement! : c);
      setCourses(updated);
      setEditingCourse(replacement!);
      if (catalogReady) {
        await persistCourses(updated);
        window.dispatchEvent(new Event("catalog-updated"));
      }
      setCourseSuccess("Curso reemplazado correctamente.");
    } catch {
      setCourseError("No se pudo guardar el catalogo en el servidor.");
      void refreshCatalog();
    } finally {
      setImporting(false);
    }
  };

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
      <input ref={fileInputRef} type="file" accept=".json,application/json" className="hidden" onChange={handleImportFile} />
      <input ref={replaceFileRef} type="file" accept=".json,application/json" className="hidden" onChange={handleReplaceCourse} />
      {importErrors ? (
        <div className="mb-4 rounded-xl border border-destructive/40 bg-destructive/10 p-4">
          <p className="text-sm font-semibold text-destructive mb-2">Errores de validacion ({importErrors.length}):</p>
          <ul className="text-xs text-destructive/90 list-disc list-inside space-y-0.5 font-mono max-h-64 overflow-y-auto">
            {importErrors.map((err, i) => <li key={i}>{err}</li>)}
          </ul>
        </div>
      ) : null}

      <AlertDialog open={deleteConfirm !== null} onOpenChange={(open) => { if (!open) setDeleteConfirm(null); }}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Eliminar curso</AlertDialogTitle>
            <AlertDialogDescription>
              Esta accion no se puede deshacer. El curso y todo su contenido se eliminaran permanentemente del catalogo.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction onClick={handleDeleteCourse} className="bg-destructive text-destructive-foreground hover:bg-destructive/90">
              Eliminar
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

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
          <button
            onClick={() => { setImportErrors(null); fileInputRef.current?.click(); }}
            disabled={importing}
            className="ml-auto px-4 py-3 text-sm font-semibold text-muted-foreground hover:text-foreground transition flex items-center gap-1.5"
          >
            <Upload className="h-4 w-4" /> {importing ? "Importando..." : "Importar"}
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
                        <h3 className="text-lg font-semibold text-foreground cursor-pointer hover:text-primary transition-colors" onClick={() => openCourseEditor(course)}>{course.title}</h3>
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
                          className="gap-1.5"
                          onClick={() => navigate(`/instructor/content/preview/${course.id}`)}
                        >
                          <Eye className="h-4 w-4" /> Vista previa
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5"
                          onClick={() => downloadCourse(course)}
                        >
                          <Download className="h-4 w-4" /> Descargar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          className="gap-1.5 text-destructive hover:bg-destructive/10"
                          onClick={() => setDeleteConfirm(course.id)}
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
                <textarea
                  className="mt-2 min-h-[80px] w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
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
                  <label className="block text-sm font-semibold text-foreground">Rama (Learning Path)</label>
                  {learningPaths.length > 0 ? (
                    <SearchableSelect
                      options={uniqueLearningPaths}
                      value={newCourse.domain}
                      onChange={(v) => setNewCourse({ ...newCourse, domain: v })}
                      placeholder="Selecciona una rama..."
                      searchPlaceholder="Buscar rama..."
                      emptyMessage="Sin ramas disponibles"
                      getOptionValue={(lp) => lp.domain}
                      getOptionLabel={(lp) => `${lp.title} (${lp.domain})`}
                    />
                  ) : (
                    <Input
                      value={newCourse.domain}
                      onChange={(event) => setNewCourse({ ...newCourse, domain: event.target.value })}
                      placeholder="ej: compilers"
                    />
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Tipo</label>
                  <StyledSelect
                    className="mt-2"
                    value={newCourse.tier}
                    onChange={(event) => setNewCourse({ ...newCourse, tier: event.target.value as TierType })}
                  >
                    <option value="base">Base</option>
                    <option value="pro">Pro</option>
                  </StyledSelect>
                </div>
              </div>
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

        {tab === "edit" && editingCourse && classEditOpen && selectedClassID ? (
          <ClassEditor
            course={editingCourse}
            classId={selectedClassID}
            onUpdateCourse={setEditingCourse}
            onSave={async () => {
              if (!editingCourse) return;
              const recalculated = recalculateCourseMetrics(editingCourse);
              setEditingCourse(recalculated);
              const updated = courses.map((c) => c.id === recalculated.id ? recalculated : c);
              setCourses(updated);
              if (catalogReady) await persistCourses(updated);
            }}
            onClose={() => setClassEditOpen(false)}
          />
        ) : tab === "edit" && editingCourse ? (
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

                  <Button
                    variant="outline"
                    onClick={() => navigate(`/instructor/content/preview/${editingCourse.id}`)}
                    className="gap-2"
                  >
                    <Eye className="h-4 w-4" /> Vista previa
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    disabled={importing}
                    onClick={() => { setImportErrors(null); replaceFileRef.current?.click(); }}
                  >
                    <Upload className="h-4 w-4" /> {importing ? "..." : "Reemplazar"}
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
                  <textarea
                    className="mt-2 min-h-[80px] w-full rounded-xl border border-border/35 bg-background/70 px-4 py-2.5 text-sm"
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
                  <label className="block text-sm font-semibold text-foreground">Rama (Learning Path)</label>
                  {learningPaths.length > 0 ? (
                    <SearchableSelect
                      options={uniqueLearningPaths}
                      value={editingCourse.domain}
                      onChange={(v) => setEditingCourse({ ...editingCourse, domain: v })}
                      placeholder="Selecciona una rama..."
                      searchPlaceholder="Buscar rama..."
                      emptyMessage="Sin ramas disponibles"
                      getOptionValue={(lp) => lp.domain}
                      getOptionLabel={(lp) => `${lp.title} (${lp.domain})`}
                    />
                  ) : (
                    <Input
                      value={editingCourse.domain}
                      onChange={(event) => setEditingCourse({ ...editingCourse, domain: event.target.value })}
                      placeholder={editingCourse.domain}
                    />
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Tipo de curso</label>
                  <StyledSelect
                    className="mt-2"
                    value={editingCourse.tier}
                    onChange={(event) => {
                      const nextTier = event.target.value as TierType;
                      setEditingCourse({ ...editingCourse, tier: nextTier });
                    }}
                  >
                    <option value="base">Base</option>
                    <option value="pro">Pro</option>
                  </StyledSelect>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Estado</label>
                  <StyledSelect
                    className="mt-2"
                    value={editingCourse.status}
                    onChange={(event) => setEditingCourse({ ...editingCourse, status: event.target.value as CourseStatus })}
                    disabled={user?.role !== "admin"}
                  >
                    <option value="draft">Borrador</option>
                    <option value="pending">Pendiente</option>
                    <option value="published">Publicado</option>
                  </StyledSelect>
                  {user?.role !== "admin" && (
                    <p className="mt-1 text-[10px] text-muted-foreground italic">
                      Solo administradores pueden cambiar el estado manualmente.
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Nivel</label>
                  <StyledSelect
                    className="mt-2"
                    value={editingCourse.level || "Intermedio"}
                    onChange={(event) => setEditingCourse({ ...editingCourse, level: event.target.value as "Principiante" | "Intermedio" | "Avanzado" })}
                  >
                    <option value="Principiante">Principiante</option>
                    <option value="Intermedio">Intermedio</option>
                    <option value="Avanzado">Avanzado</option>
                  </StyledSelect>
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Otros monitores</label>
                  <MonitorMultiSelect
                    value={editingCourse.coMonitors || ""}
                    onChange={(value) => setEditingCourse({ ...editingCourse, coMonitors: value })}
                    excludeUsername={editingCourse.createdBy}
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Que aprenderas</label>
                  <TagInput
                    tags={editingCourse.whatYouWillLearn || []}
                    onChange={(tags) => setEditingCourse({ ...editingCourse, whatYouWillLearn: tags })}
                    placeholder="Escribe lo que aprenderan y presiona Enter"
                  />
                </div>
                <div>
                  <label className="block text-sm font-semibold text-foreground">Habilidades</label>
                  <TagInput
                    tags={editingCourse.skills || []}
                    onChange={(tags) => setEditingCourse({ ...editingCourse, skills: tags })}
                    placeholder="Escribe una habilidad y presiona Enter"
                  />
                </div>
              </div>
            </div>

            <div className="rounded-2xl border border-border/30 bg-background/35 p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-semibold text-foreground">Clases</h3>
                  <Button size="sm" variant="outline" className="h-8 gap-1" onClick={addClassToCourse}>
                    <Plus className="h-3.5 w-3.5" /> Clase
                  </Button>
                </div>
                <DndContext
                  sensors={classSensors}
                  collisionDetection={closestCenter}
                  onDragEnd={handleClassDragEnd}
                >
                  <SortableContext
                    items={editingCourse.classes.map((c) => c.id)}
                    strategy={verticalListSortingStrategy}
                  >
                    <div className="space-y-2">
                      {editingCourse.classes.length === 0 ? (
                        <p className="text-sm text-muted-foreground">No hay clases. Crea una nueva.</p>
                      ) : (
                        editingCourse.classes.map((courseClass) => (
                          <SortableClassItem
                            key={courseClass.id}
                            courseClass={courseClass}
                            isSelected={selectedClassID === courseClass.id}
                            onSelect={() => {
                              setSelectedClassID(courseClass.id);
                              setSelectedActivityID(courseClass.activities[0]?.id || "");
                            }}
                            onEdit={() => {
                              setSelectedClassID(courseClass.id);
                              setSelectedActivityID(courseClass.activities[0]?.id || "");
                              setClassEditOpen(true);
                            }}
                            onDelete={() => removeClassFromCourse(courseClass.id)}
                          />
                        ))
                      )}
                    </div>
                  </SortableContext>
                </DndContext>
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
