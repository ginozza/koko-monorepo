import { useRef, useState, type DragEvent, type ChangeEvent } from "react";
import { Upload, FileText, Loader2, AlertCircle, CheckCircle2 } from "lucide-react";

interface Props {
  onUpload: (file: File) => Promise<{ pageCount: number; charCount: number; pdfName: string } | null>;
  disabled?: boolean;
}

export function AIPDFUpload({ onUpload, disabled }: Props) {
  const [dragOver, setDragOver] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [result, setResult] = useState<{ pageCount: number; charCount: number; pdfName: string } | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = async (file: File) => {
    const name = file.name.toLowerCase();
    if (!name.endsWith(".md") && !name.endsWith(".markdown")) {
      setUploadError("Solo se aceptan archivos Markdown (.md)");
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      setUploadError("El archivo no debe superar 25MB");
      return;
    }
    setUploadError(null);
    setUploading(true);
    const res = await onUpload(file);
    setUploading(false);
    if (res) setResult(res);
  };

  const onDrop = (e: DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    const file = e.dataTransfer.files[0];
    if (file) handleFile(file);
  };

  const onInputChange = (e: ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) handleFile(file);
  };

  if (result) {
    return (
      <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3">
        <div className="flex items-start gap-2">
          <CheckCircle2 className="h-5 w-5 text-emerald-400 mt-0.5 shrink-0" />
          <div className="min-w-0">
            <p className="text-sm font-medium text-emerald-300 truncate">{result.pdfName}</p>
            <p className="text-xs text-emerald-400/70">
              {result.charCount.toLocaleString()} caracteres cargados
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div
        className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors cursor-pointer ${
          dragOver
            ? "border-primary bg-primary/10"
            : "border-border/50 hover:border-primary/50 hover:bg-muted/20"
        } ${disabled ? "opacity-50 pointer-events-none" : ""}`}
        onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={onDrop}
        onClick={() => fileRef.current?.click()}
      >
        {uploading ? (
          <div className="flex flex-col items-center gap-2">
            <Loader2 className="h-8 w-8 animate-spin text-primary" />
            <p className="text-sm text-muted-foreground">Analizando archivo Markdown...</p>
          </div>
        ) : (
          <div className="flex flex-col items-center gap-2">
            <Upload className="h-8 w-8 text-muted-foreground" />
            <p className="text-sm font-medium">
              Arrastra tu archivo aquí o haz clic para seleccionar
            </p>
            <p className="text-xs text-muted-foreground">Markdown (.md), máximo 25MB</p>
          </div>
        )}
        <input
          ref={fileRef}
          type="file"
          accept=".md,.markdown"
          onChange={onInputChange}
          className="hidden"
        />
      </div>
      {uploadError && (
        <div className="flex items-center gap-2 text-xs text-red-400">
          <AlertCircle className="h-3.5 w-3.5" />
          {uploadError}
        </div>
      )}
    </div>
  );
}
