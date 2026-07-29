import { useState, useEffect, useCallback } from "react";
import { useAdminProposals, useCatalogVersions, useCatalogState, useCatalogComparison } from "@/hooks/useAdminData";
import { useApproveProposal, useRejectProposal, usePublishCatalog, useRollbackCatalog } from "@/hooks/useAdminMutations";
import { AdminDataTable, type Column } from "@/components/admin/AdminDataTable";
import { AdminStatusBadge } from "@/components/admin/AdminStatusBadge";
import { Button } from "@/components/ui/button";
import { useNavigate } from "react-router-dom";
import { CoursePreview } from "@/components/admin/CoursePreview";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { StyledSelect } from "@/components/ui/StyledSelect";
import { SearchableSelect } from "@/components/ui/SearchableSelect";
import { toast } from "sonner";
import { csrfHeaders } from "@/lib/csrf";
import type { ContentProposal } from "@/hooks/useAdminData";
import { Check, X, BookOpen, Edit, Eye, GitBranch, RefreshCw, Plus, GraduationCap, Trash2 } from "lucide-react";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";

const API = "/api/admin";

interface LearningPath {
  id: string;
  slug: string;
  domain: string;
  title: string;
  description: string;
  level: string;
  moduleIds: string[];
}

interface GuidedCourse {
  id: string;
  learningPathId: string;
  title: string;
  description: string;
  requiresPlan: string;
  moduleIds: string[];
}

function emptyLearningPath(): LearningPath {
  return { id: "", slug: "", domain: "", title: "", description: "", level: "intermediate", moduleIds: [] };
}

function emptyGuidedCourse(): GuidedCourse {
  return { id: "", learningPathId: "", title: "", description: "", requiresPlan: "base", moduleIds: [] };
}

function CreateLearningPathForm({ editItem, onSaved, onCancel }: {
  editItem?: LearningPath | null;
  onSaved?: () => void;
  onCancel?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(editItem ?? emptyLearningPath());
  const isEdit = !!editItem;

  useEffect(() => {
    setForm(editItem ?? emptyLearningPath());
  }, [editItem]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id || !form.domain || !form.title) return;
    setBusy(true);
    try {
      const body = JSON.stringify({
        id: form.id.trim(),
        slug: form.slug.trim() || form.id.trim(),
        domain: form.domain.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        level: form.level,
        moduleIds: form.moduleIds || [],
      });
      const res = await fetch(`${API}/learning-paths`, {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({ error: "Error" })) as { error?: string }).error || "Error");
      toast.success(isEdit ? "Rama actualizada" : "Rama creada", {
        description: `"${form.title}" se ${isEdit ? "actualizó" : "creó"} correctamente.`,
      });
      setForm(emptyLearningPath());
      onSaved?.();
    } catch (err) {
      toast.error("Error", { description: err instanceof Error ? err.message : "No se pudo guardar la rama." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <GraduationCap className="h-4 w-4" />
          {isEdit ? "Editar Rama (Learning Path)" : "Nueva Rama (Learning Path)"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="lp-id">ID</Label>
              <Input id="lp-id" placeholder="ej: lp-compilers" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} required disabled={isEdit} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lp-domain">Dominio</Label>
              <Input id="lp-domain" placeholder="ej: compilers" value={form.domain} onChange={(e) => setForm({ ...form, domain: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="lp-level">Nivel</Label>
              <StyledSelect id="lp-level" value={form.level} onChange={(e) => setForm({ ...form, level: e.target.value })}>
                <option value="beginner">Beginner</option>
                <option value="intermediate">Intermediate</option>
                <option value="advanced">Advanced</option>
              </StyledSelect>
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lp-title">Titulo</Label>
            <Input id="lp-title" placeholder="ej: Rama de Compiladores" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="lp-desc">Descripcion</Label>
            <Textarea id="lp-desc" placeholder="Breve descripcion de la rama" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} size="sm">
              {busy ? "Guardando..." : isEdit ? "Actualizar Rama" : "Crear Rama"}
            </Button>
            {isEdit && onCancel ? (
              <Button type="button" variant="outline" size="sm" onClick={onCancel}>Cancelar</Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

function CreateGuidedCourseForm({ editItem, onSaved, onCancel, learningPaths }: {
  editItem?: GuidedCourse | null;
  onSaved?: () => void;
  onCancel?: () => void;
  learningPaths?: LearningPath[];
}) {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState(editItem ?? emptyGuidedCourse());
  const isEdit = !!editItem;

  useEffect(() => {
    setForm(editItem ?? emptyGuidedCourse());
  }, [editItem]);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id || !form.learningPathId || !form.title) return;
    setBusy(true);
    try {
      const body = JSON.stringify({
        id: form.id.trim(),
        learningPathId: form.learningPathId.trim(),
        title: form.title.trim(),
        description: form.description.trim(),
        requiresPlan: form.requiresPlan,
        moduleIds: form.moduleIds || [],
      });
      const res = await fetch(`${API}/guided-courses`, {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body,
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({ error: "Error" })) as { error?: string }).error || "Error");
      toast.success(isEdit ? "Curso actualizado" : "Curso creado", {
        description: `"${form.title}" se ${isEdit ? "actualizó" : "creó"} correctamente.`,
      });
      setForm(emptyGuidedCourse());
      onSaved?.();
    } catch (err) {
      toast.error("Error", { description: err instanceof Error ? err.message : "No se pudo guardar el curso." });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2">
          <BookOpen className="h-4 w-4" />
          {isEdit ? "Editar Curso Guiado" : "Nuevo Curso Guiado"}
        </CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gc-id">ID</Label>
              <Input id="gc-id" placeholder="ej: compilers-intro" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} required disabled={isEdit} />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gc-lpid">Learning Path ID</Label>
              {learningPaths && learningPaths.length > 0 ? (
                <SearchableSelect
                  options={learningPaths}
                  value={form.learningPathId}
                  onChange={(v) => setForm({ ...form, learningPathId: v })}
                  placeholder="Selecciona una rama..."
                  searchPlaceholder="Buscar rama..."
                  emptyMessage="Sin ramas disponibles"
                  getOptionValue={(lp) => lp.id}
                  getOptionLabel={(lp) => `${lp.title} (${lp.domain})`}
                />
              ) : (
                <Input id="gc-lpid" placeholder="ej: lp-compilers" value={form.learningPathId} onChange={(e) => setForm({ ...form, learningPathId: e.target.value })} required />
              )}
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-title">Titulo</Label>
            <Input id="gc-title" placeholder="ej: Introduccion a Compiladores" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-desc">Descripcion</Label>
            <Textarea id="gc-desc" placeholder="Breve descripcion del curso" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-plan">Plan requerido</Label>
            <StyledSelect id="gc-plan" value={form.requiresPlan} onChange={(e) => setForm({ ...form, requiresPlan: e.target.value })}>
              <option value="base">Base</option>
              <option value="guiado">Premium (guiado)</option>
            </StyledSelect>
          </div>
          <div className="flex gap-2">
            <Button type="submit" disabled={busy} size="sm">
              {busy ? "Guardando..." : isEdit ? "Actualizar Curso" : "Crear Curso"}
            </Button>
            {isEdit && onCancel ? (
              <Button type="button" variant="outline" size="sm" onClick={onCancel}>Cancelar</Button>
            ) : null}
          </div>
        </form>
      </CardContent>
    </Card>
  );
}

export default function AdminContent() {
  const navigate = useNavigate();
  const { data: proposals } = useAdminProposals("all");
  const { data: versions } = useCatalogVersions();
  const { data: catalogState } = useCatalogState();
  const approve = useApproveProposal();
  const reject = useRejectProposal();
  const publish = usePublishCatalog();
  const rollback = useRollbackCatalog();

  const [proposalStatus, setProposalStatus] = useState("pending");
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({});
  const [baseVersion, setBaseVersion] = useState(0);
  const [targetVersion, setTargetVersion] = useState(0);
  const { data: comparison } = useCatalogComparison(baseVersion, targetVersion);
  const [publishReason, setPublishReason] = useState("");
  const [rollbackReason, setRollbackReason] = useState("");
  const [previewCourseId, setPreviewCourseId] = useState("");

  const [learningPaths, setLearningPaths] = useState<LearningPath[]>([]);
  const [guidedCourses, setGuidedCourses] = useState<GuidedCourse[]>([]);
  const [editLearningPath, setEditLearningPath] = useState<LearningPath | null>(null);
  const [showCreateLP, setShowCreateLP] = useState(false);
  const [deleteLpId, setDeleteLpId] = useState("");
  const [deleteLpTitle, setDeleteLpTitle] = useState("");
  const [deletingLp, setDeletingLp] = useState(false);
  const [editGuidedCourse, setEditGuidedCourse] = useState<GuidedCourse | null>(null);
  const [showCreateGC, setShowCreateGC] = useState(false);
  const [lpPage, setLpPage] = useState(1);
  const [gcPage, setGcPage] = useState(1);
  const ADMIN_PAGE_SIZE = 10;

  const fetchData = useCallback(async () => {
    try {
      const ts = Date.now();
      const [lpRes, gcRes] = await Promise.all([
        fetch(`/api/learning-paths?limit=1000&_=${ts}`),
        fetch(`/api/guided-courses?limit=1000&_=${ts}`),
      ]);
      if (lpRes.ok) {
        const lpData = await lpRes.json();
        setLearningPaths(Array.isArray(lpData) ? lpData : (lpData?.items ?? []));
      }
      if (gcRes.ok) {
        const gcData = await gcRes.json();
        setGuidedCourses(Array.isArray(gcData) ? gcData : (gcData?.items ?? []));
      }
    } catch { /* ignore */ }
  }, []);

  useEffect(() => { fetchData(); }, [fetchData]);

  const handleDeleteLp = async () => {
    setDeletingLp(true);
    try {
      const res = await fetch(`${API}/learning-paths/${deleteLpId}`, {
        method: "DELETE",
        credentials: "include",
        headers: csrfHeaders(),
      });
      if (!res.ok) throw new Error("Error al borrar");
      toast.success("Rama eliminada", { description: `"${deleteLpTitle}" fue eliminada.` });
      setDeleteLpId("");
      fetchData();
    } catch {
      toast.error("Error", { description: "No se pudo eliminar la rama." });
    } finally {
      setDeletingLp(false);
    }
  };

  const filteredProposals = proposals?.filter((p) =>
    proposalStatus === "all" ? true : p.status === proposalStatus
  ) ?? [];

  const proposalColumns: Column<ContentProposal>[] = [
    {
      key: "title",
      header: "Titulo",
      render: (p) => (
        <div>
          <span className="font-medium text-sm">{p.title || "Sin titulo"}</span>
          <span className="text-xs text-muted-foreground block">por {p.authorName}</span>
        </div>
      ),
    },
    {
      key: "target",
      header: "Tipo",
      render: (p) => (
        <span className="text-xs">
          {p.operation === "create" ? "Crear" : p.operation === "delete" ? "Borrar" : "Editar"} {p.target}
        </span>
      ),
    },
    {
      key: "status",
      header: "Estado",
      render: (p) => <AdminStatusBadge status={p.status} />,
    },
    {
      key: "actions",
      header: "Acciones",
      render: (p) => {
        if (p.status !== "pending") return null;
        return (
          <div className="flex items-center gap-2">
            {p.target === "catalog_course" && p.entityId && (
              <>
                <Button size="sm" variant="ghost" onClick={() => setPreviewCourseId(p.entityId)} title="Vista previa del curso">
                  <Eye className="h-3.5 w-3.5 text-sky-400" />
                </Button>
                <Button size="sm" variant="ghost" onClick={() => navigate(`/instructor/content`)} title="Abrir editor LMS">
                  <Edit className="h-3.5 w-3.5 text-muted-foreground" />
                </Button>
              </>
            )}
            <input
              className="text-xs text-muted-foreground bg-transparent border-none outline-none p-0 w-28"
              placeholder="Nota..."
              value={reviewNotes[p.id] || ""}
              onChange={(e) => setReviewNotes((n) => ({ ...n, [p.id]: e.target.value }))}
            />
            <Button size="sm" variant="ghost" onClick={() => approve.mutate({ id: p.id, note: reviewNotes[p.id] || "" })}>
              <Check className="h-3.5 w-3.5 text-green-600" />
            </Button>
            <Button size="sm" variant="ghost" onClick={() => reject.mutate({ id: p.id, note: reviewNotes[p.id] || "" })}>
              <X className="h-3.5 w-3.5 text-red-600" />
            </Button>
          </div>
        );
      },
      className: "w-80",
    },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Contenido LMS</h1>
        <p className="text-sm text-muted-foreground mt-1">Gestion de catalogo, propuestas y versionado</p>
      </div>

      <Tabs defaultValue="proposals">
        <TabsList>
          <TabsTrigger value="proposals">
            <BookOpen className="h-3.5 w-3.5 mr-1" /> Propuestas
          </TabsTrigger>
          <TabsTrigger value="create">
            <Plus className="h-3.5 w-3.5 mr-1" /> Crear
          </TabsTrigger>
          <TabsTrigger value="catalog">
            <GitBranch className="h-3.5 w-3.5 mr-1" /> Versionado
          </TabsTrigger>
        </TabsList>

        <TabsContent value="create" className="space-y-4 mt-4">
          {(editLearningPath || showCreateLP) ? (
            <CreateLearningPathForm
              editItem={editLearningPath}
              onSaved={() => { setEditLearningPath(null); setShowCreateLP(false); fetchData(); }}
              onCancel={() => { setEditLearningPath(null); setShowCreateLP(false); }}
            />
          ) : null}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <GraduationCap className="h-4 w-4" /> Ramas de aprendizaje ({learningPaths.length})
              </CardTitle>
              <Button size="sm" onClick={() => { setShowCreateLP(true); setEditLearningPath(null); setEditGuidedCourse(null); setShowCreateGC(false); }}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Nueva rama
              </Button>
            </CardHeader>
            {learningPaths.length === 0 ? (
              <CardContent>
                <p className="text-sm text-muted-foreground text-center py-6">
                  No hay ramas todavía. Haz clic en "Nueva rama" para crear la primera.
                </p>
              </CardContent>
            ) : (
              <CardContent className="p-0">
                <div className="divide-y divide-border/40">
                  {learningPaths.slice((lpPage - 1) * ADMIN_PAGE_SIZE, lpPage * ADMIN_PAGE_SIZE).map((lp) => (
                    <div key={lp.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/30">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{lp.title}</p>
                        <p className="text-xs text-muted-foreground truncate">{lp.id} — {lp.domain} — {lp.level}</p>
                      </div>
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setEditLearningPath(lp); setShowCreateLP(false); setEditGuidedCourse(null); setShowCreateGC(false); }}
                        >
                          <Edit className="h-3.5 w-3.5 mr-1" /> Editar
                        </Button>
                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => { setDeleteLpId(lp.id); setDeleteLpTitle(lp.title); }}
                        >
                          <Trash2 className="h-3.5 w-3.5 text-red-500" />
                        </Button>
                      </div>
                    </div>
                  ))}
                </div>
                {learningPaths.length > ADMIN_PAGE_SIZE ? (
                  <div className="flex items-center justify-between px-4 py-2 border-t border-border/40">
                    <Button size="sm" variant="ghost" disabled={lpPage <= 1} onClick={() => setLpPage((p) => p - 1)}>
                      Anterior
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Pág {lpPage} de {Math.ceil(learningPaths.length / ADMIN_PAGE_SIZE)}
                    </span>
                    <Button size="sm" variant="ghost" disabled={lpPage >= Math.ceil(learningPaths.length / ADMIN_PAGE_SIZE)} onClick={() => setLpPage((p) => p + 1)}>
                      Siguiente
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            )}
          </Card>

          {(editGuidedCourse || showCreateGC) ? (
            <CreateGuidedCourseForm
              editItem={editGuidedCourse}
              learningPaths={learningPaths}
              onSaved={() => { setEditGuidedCourse(null); setShowCreateGC(false); fetchData(); }}
              onCancel={() => { setEditGuidedCourse(null); setShowCreateGC(false); }}
            />
          ) : null}

          <Card>
            <CardHeader className="flex flex-row items-center justify-between">
              <CardTitle className="text-sm font-medium flex items-center gap-2">
                <BookOpen className="h-4 w-4" /> Cursos guiados ({guidedCourses.length})
              </CardTitle>
              <Button size="sm" onClick={() => { setShowCreateGC(true); setEditGuidedCourse(null); setEditLearningPath(null); setShowCreateLP(false); }}>
                <Plus className="h-3.5 w-3.5 mr-1" /> Nuevo curso
              </Button>
            </CardHeader>
            {guidedCourses.length === 0 ? (
              <CardContent>
                <p className="text-sm text-muted-foreground text-center py-6">
                  No hay cursos todavía. Haz clic en "Nuevo curso" para crear el primero.
                </p>
              </CardContent>
            ) : (
              <CardContent className="p-0">
                <div className="divide-y divide-border/40">
                  {guidedCourses.slice((gcPage - 1) * ADMIN_PAGE_SIZE, gcPage * ADMIN_PAGE_SIZE).map((gc) => (
                    <div key={gc.id} className="flex items-center justify-between px-4 py-2.5 hover:bg-muted/30">
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium truncate">{gc.title}</p>
                        <p className="text-xs text-muted-foreground truncate">
                          {gc.id} — LP: {gc.learningPathId} — {gc.requiresPlan === "guiado" ? "Premium" : "Base"}
                        </p>
                      </div>
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => { setEditGuidedCourse(gc); setShowCreateGC(false); setEditLearningPath(null); setShowCreateLP(false); }}
                      >
                        <Edit className="h-3.5 w-3.5 mr-1" /> Editar
                      </Button>
                    </div>
                  ))}
                </div>
                {guidedCourses.length > ADMIN_PAGE_SIZE ? (
                  <div className="flex items-center justify-between px-4 py-2 border-t border-border/40">
                    <Button size="sm" variant="ghost" disabled={gcPage <= 1} onClick={() => setGcPage((p) => p - 1)}>
                      Anterior
                    </Button>
                    <span className="text-xs text-muted-foreground">
                      Pág {gcPage} de {Math.ceil(guidedCourses.length / ADMIN_PAGE_SIZE)}
                    </span>
                    <Button size="sm" variant="ghost" disabled={gcPage >= Math.ceil(guidedCourses.length / ADMIN_PAGE_SIZE)} onClick={() => setGcPage((p) => p + 1)}>
                      Siguiente
                    </Button>
                  </div>
                ) : null}
              </CardContent>
            )}
          </Card>
        </TabsContent>

        <TabsContent value="proposals" className="space-y-4 mt-4">
          <div className="flex items-center gap-2">
            {["pending", "approved", "rejected", "all"].map((s) => (
              <button
                key={s}
                onClick={() => setProposalStatus(s)}
                className={`px-3 py-1 text-xs rounded-full border ${
                  proposalStatus === s
                    ? "bg-primary text-primary-foreground border-primary"
                    : "bg-background text-muted-foreground border-border hover:bg-muted"
                }`}
              >
                {s === "all" ? "Todas" : s === "pending" ? "Pendientes" : s === "approved" ? "Aprobadas" : "Rechazadas"}
              </button>
            ))}
          </div>
          <AdminDataTable
            columns={proposalColumns}
            data={filteredProposals}
            keyField="id"
            emptyMessage="Sin solicitudes LMS registradas."
          />
        </TabsContent>

        <TabsContent value="catalog" className="space-y-4 mt-4">
          {catalogState && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">Estado del Catalogo</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex gap-4 text-sm">
                  <div>
                    <span className="text-muted-foreground">Latest: </span>
                    <span className="font-mono font-bold">v{catalogState.latestVersion}</span>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Publicado: </span>
                    <span className="font-mono font-bold">v{catalogState.publishedVersion}</span>
                  </div>
                </div>

                <div className="flex flex-wrap gap-4 mt-4">
                  {/* Publish */}
                  <div className="flex-1 min-w-64 border rounded-xl p-4">
                    <h4 className="text-sm font-medium mb-2">Publicar version</h4>
                    <Input
                      className="mb-2"
                      placeholder="Razon de publicacion"
                      value={publishReason}
                      onChange={(e) => setPublishReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      onClick={() => {
                        if (catalogState) publish.mutate({ version: catalogState.latestVersion, reason: publishReason });
                      }}
                      disabled={!publishReason || publish.isPending}
                    >
                      <Check className="h-3.5 w-3.5 mr-1" /> Publicar v{catalogState.latestVersion}
                    </Button>
                  </div>

                  {/* Rollback */}
                  <div className="flex-1 min-w-64 border rounded-xl p-4">
                    <h4 className="text-sm font-medium mb-2">Rollback</h4>
                    <Input
                      className="mb-2"
                      placeholder="Razon de rollback"
                      value={rollbackReason}
                      onChange={(e) => setRollbackReason(e.target.value)}
                    />
                    <Button
                      size="sm"
                      variant="destructive"
                      onClick={() => {
                        if (catalogState) rollback.mutate({ version: catalogState.publishedVersion - 1, reason: rollbackReason });
                      }}
                      disabled={!rollbackReason || rollback.isPending}
                    >
                      <RefreshCw className="h-3.5 w-3.5 mr-1" /> Rollback a v{(catalogState?.publishedVersion ?? 1) - 1}
                    </Button>
                  </div>
                </div>
              </CardContent>
            </Card>
          )}

          {/* Version comparison */}
          {versions && versions.length >= 2 && (
            <Card>
              <CardHeader>
                <CardTitle className="text-sm font-medium">Comparar versiones</CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-3 mb-4">
                  <select
                    className="border rounded px-2 py-1 text-sm bg-background text-foreground"
                    value={baseVersion}
                    onChange={(e) => setBaseVersion(Number(e.target.value))}
                  >
                    <option value={0}>Base...</option>
                    {versions.map((v) => (
                      <option key={v.version} value={v.version}>v{v.version}</option>
                    ))}
                  </select>
                  <span className="text-muted-foreground text-sm">vs</span>
                  <select
                    className="border rounded px-2 py-1 text-sm bg-background text-foreground"
                    value={targetVersion}
                    onChange={(e) => setTargetVersion(Number(e.target.value))}
                  >
                    <option value={0}>Target...</option>
                    {versions.map((v) => (
                      <option key={v.version} value={v.version}>v{v.version}</option>
                    ))}
                  </select>
                </div>
                {comparison && (
                  <div className="grid grid-cols-3 gap-3 text-sm">
                    <div className="text-center p-3 bg-muted/30 rounded-lg">
                      <div className="font-bold text-lg">{comparison.base.courseCount}</div>
                      <div className="text-muted-foreground">cursos base</div>
                    </div>
                    <div className="text-center p-3 bg-muted/30 rounded-lg">
                      <div className="font-bold text-lg">{comparison.target.courseCount}</div>
                      <div className="text-muted-foreground">cursos target</div>
                    </div>
                    <div className="text-center p-3 bg-muted/30 rounded-lg">
                      <div className="font-bold text-lg">{comparison.addedCourseIds.length + comparison.removedCourseIds.length + comparison.modifiedCourseIds.length}</div>
                      <div className="text-muted-foreground">cambios</div>
                    </div>
                    {comparison.addedCourseIds.length > 0 && (
                      <p className="col-span-3 text-xs text-green-600">+{comparison.addedCourseIds.length} agregados: {comparison.addedCourseIds.join(", ")}</p>
                    )}
                    {comparison.removedCourseIds.length > 0 && (
                      <p className="col-span-3 text-xs text-red-600">-{comparison.removedCourseIds.length} removidos: {comparison.removedCourseIds.join(", ")}</p>
                    )}
                    {comparison.modifiedCourseIds.length > 0 && (
                      <p className="col-span-3 text-xs text-yellow-600">~{comparison.modifiedCourseIds.length} modificados: {comparison.modifiedCourseIds.join(", ")}</p>
                    )}
                  </div>
                )}
              </CardContent>
            </Card>
          )}
        </TabsContent>
      </Tabs>

      <CoursePreview
        courseId={previewCourseId}
        open={!!previewCourseId}
        onClose={() => setPreviewCourseId("")}
      />

      <ConfirmDialog
        open={!!deleteLpId}
        onOpenChange={(open) => { if (!open) setDeleteLpId(""); }}
        title="¿Eliminar rama?"
        description={`¿Estás seguro? "${deleteLpTitle}" se eliminará permanentemente.`}
        confirmLabel="Eliminar"
        onConfirm={handleDeleteLp}
        loading={deletingLp}
      />
    </div>
  );
}
