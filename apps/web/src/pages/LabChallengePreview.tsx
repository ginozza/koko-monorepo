import { useEffect, useMemo, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import hljs from "highlight.js";
import "highlight.js/styles/github-dark.css";
import { ArrowLeft, FileText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { LabPrompt } from "@/components/lab/LabPrompt";
import { LabProcessDiagram } from "@/components/lab/LabProcessDiagram";
import { formatLabDifficulty, formatLabTopic } from "@/components/lab/labPresentation";

interface LabChallenge {
  id: string;
  title: string;
  topic: string;
  difficulty: string;
  prompt?: string;
  starter_code?: string;
  input_files?: { name: string; content: string; description?: string }[];
  unlocked: boolean;
}

const LabChallengePreview = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const [challenge, setChallenge] = useState<LabChallenge | null>(null);

  useEffect(() => {
    fetch("/api/lab/catalog", { credentials: "include" })
      .then((r) => r.json())
      .then((data) => setChallenge(data.challenges?.find((x: LabChallenge) => x.id === id) ?? null));
  }, [id]);

  const starterCodeHtml = useMemo(() => {
    if (!challenge?.starter_code) return "";
    return hljs.highlightAuto(challenge.starter_code, ["c", "cpp", "python", "bash", "java"]).value;
  }, [challenge?.starter_code]);

  if (!challenge) return <div className="flex min-h-[60vh] items-center justify-center text-muted-foreground">Cargando parcial...</div>;

  if (!challenge.unlocked || !challenge.prompt) {
    return <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 px-4 text-center"><FileText className="h-8 w-8 text-primary" /><p className="max-w-md text-muted-foreground">Debes desbloquear este parcial antes de revisar el enunciado completo.</p><Button onClick={() => navigate("/lab")}>Volver a parciales</Button></div>;
  }

  return (
    <section className="min-h-full bg-muted/30 px-4 py-8 text-foreground md:px-8 md:py-12">
      <Helmet><title>{challenge.title} | Parcial | Koko Lab</title></Helmet>
      <article className="lab-document lab-print-area mx-auto w-full max-w-4xl overflow-hidden rounded-xl border border-border/70 bg-card shadow-[0_18px_60px_hsl(var(--foreground)/0.10)]">
        <header className="relative overflow-hidden border-b border-border/70 px-6 py-7 md:px-12">
          <div className="pointer-events-none absolute -right-7 -top-8 select-none font-serif text-8xl font-semibold tracking-tighter text-primary/[0.06]">koko</div>
          <div className="relative flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="mb-2 text-xs font-semibold uppercase tracking-[0.14em] text-primary">Parcial de laboratorio</p>
              <h1 className="font-serif text-3xl font-semibold leading-tight tracking-tight md:text-4xl">{challenge.title}</h1>
            </div>
            <dl className="grid grid-cols-2 gap-x-6 gap-y-1 text-right text-xs">
              <div><dt className="text-muted-foreground">Tema</dt><dd className="font-semibold text-foreground">{formatLabTopic(challenge.topic)}</dd></div>
              <div><dt className="text-muted-foreground">Dificultad</dt><dd className="font-semibold text-foreground">{formatLabDifficulty(challenge.difficulty)}</dd></div>
            </dl>
          </div>
        </header>

        <div className="px-6 py-8 md:px-12 md:py-10">
          <LabPrompt prompt={challenge.prompt} className="[&_h2]:font-serif [&_h3]:font-serif [&_h4]:font-serif" />
          <LabProcessDiagram challengeId={challenge.id} />
          {challenge.input_files && challenge.input_files.length > 0 && <section className="mt-8"><h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Archivos de entrada</h2><div className="grid gap-3 sm:grid-cols-2">{challenge.input_files.map((file) => <article key={file.name} className="rounded-lg border border-border/60 bg-muted/35 p-4"><h3 className="font-mono text-sm font-semibold text-foreground">{file.name}</h3>{file.description && <p className="mt-1 text-xs leading-5 text-muted-foreground">{file.description}</p>}<pre className="mt-3 max-h-48 overflow-auto rounded-md bg-background/70 p-3 text-xs text-foreground"><code>{file.content}</code></pre></article>)}</div></section>}
          {challenge.starter_code && <section className="mt-8 rounded-lg border border-border/60 bg-muted/35 p-5"><h2 className="mb-3 text-xs font-bold uppercase tracking-wider text-muted-foreground">Código base proporcionado</h2><pre className="overflow-x-auto rounded-md border border-border/50 text-sm"><code className="hljs block p-4 font-mono leading-6" dangerouslySetInnerHTML={{ __html: starterCodeHtml }} /></pre></section>}
        </div>

        <footer className="flex flex-col-reverse gap-3 border-t border-border/70 px-6 py-5 sm:flex-row sm:items-center sm:justify-between md:px-12">
          <Button variant="ghost" onClick={() => navigate("/lab")}><ArrowLeft className="mr-2 h-4 w-4" /> Parciales</Button>
          <div className="flex flex-wrap items-center gap-2">
            <Button onClick={() => navigate("/lab/workspace/" + id)} size="lg" className="print:hidden">Resolver parcial</Button>
          </div>
        </footer>
      </article>
    </section>
  );
};

export default LabChallengePreview;
