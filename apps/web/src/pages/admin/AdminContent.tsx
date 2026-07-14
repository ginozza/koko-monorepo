import { useState } from "react";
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
import { toast } from "@/hooks/use-toast";
import { csrfHeaders } from "@/lib/csrf";
import type { ContentProposal } from "@/hooks/useAdminData";
import { Check, X, BookOpen, Edit, Eye, GitBranch, RefreshCw, Plus, GraduationCap } from "lucide-react";

const API = "/api/admin";

function CreateLearningPathForm() {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ id: "", slug: "", domain: "", title: "", description: "", level: "intermediate" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id || !form.domain || !form.title) return;
    setBusy(true);
    try {
      const res = await fetch(`${API}/learning-paths`, {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ id: form.id.trim(), slug: form.slug.trim() || form.id.trim(), domain: form.domain.trim(), title: form.title.trim(), description: form.description.trim(), level: form.level, moduleIds: [] }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({ error: "Error" })) as { error?: string }).error || "Error");
      toast({ title: "Rama creada", description: `"${form.title}" se creó correctamente.` });
      setForm({ id: "", slug: "", domain: "", title: "", description: "", level: "intermediate" });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "No se pudo crear la rama.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2"><GraduationCap className="h-4 w-4" /> Nueva Rama (Learning Path)</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="space-y-1.5">
              <Label htmlFor="lp-id">ID</Label>
              <Input id="lp-id" placeholder="ej: lp-compilers" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} required />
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
            <Input id="lp-desc" placeholder="Breve descripcion de la rama" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <Button type="submit" disabled={busy} size="sm">{busy ? "Creando..." : "Crear Rama"}</Button>
        </form>
      </CardContent>
    </Card>
  );
}

function CreateGuidedCourseForm() {
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ id: "", learningPathId: "", title: "", description: "", requiresPlan: "base" as "base" | "guiado" });

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.id || !form.learningPathId || !form.title) return;
    setBusy(true);
    try {
      const res = await fetch(`${API}/guided-courses`, {
        method: "POST",
        credentials: "include",
        headers: { ...csrfHeaders(), "Content-Type": "application/json" },
        body: JSON.stringify({ id: form.id.trim(), learningPathId: form.learningPathId.trim(), title: form.title.trim(), description: form.description.trim(), requiresPlan: form.requiresPlan, moduleIds: [] }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({ error: "Error" })) as { error?: string }).error || "Error");
      toast({ title: "Curso creado", description: `"${form.title}" se creó correctamente.` });
      setForm({ id: "", learningPathId: "", title: "", description: "", requiresPlan: "base" });
    } catch (err) {
      toast({ title: "Error", description: err instanceof Error ? err.message : "No se pudo crear el curso.", variant: "destructive" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-sm font-medium flex items-center gap-2"><BookOpen className="h-4 w-4" /> Nuevo Curso Guiado</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={onSubmit} className="space-y-3">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="gc-id">ID</Label>
              <Input id="gc-id" placeholder="ej: compilers-intro" value={form.id} onChange={(e) => setForm({ ...form, id: e.target.value })} required />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="gc-lpid">Learning Path ID</Label>
              <Input id="gc-lpid" placeholder="ej: lp-compilers" value={form.learningPathId} onChange={(e) => setForm({ ...form, learningPathId: e.target.value })} required />
            </div>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-title">Titulo</Label>
            <Input id="gc-title" placeholder="ej: Introduccion a Compiladores" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-desc">Descripcion</Label>
            <Input id="gc-desc" placeholder="Breve descripcion del curso" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="gc-plan">Plan requerido</Label>
            <StyledSelect id="gc-plan" value={form.requiresPlan} onChange={(e) => setForm({ ...form, requiresPlan: e.target.value as "base" | "guiado" })}>
              <option value="base">Base</option>
              <option value="guiado">Premium (guiado)</option>
            </StyledSelect>
          </div>
          <Button type="submit" disabled={busy} size="sm">{busy ? "Creando..." : "Crear Curso"}</Button>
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
          <CreateLearningPathForm />
          <CreateGuidedCourseForm />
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
                    className="border rounded px-2 py-1 text-sm"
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
                    className="border rounded px-2 py-1 text-sm"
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
    </div>
  );
}
