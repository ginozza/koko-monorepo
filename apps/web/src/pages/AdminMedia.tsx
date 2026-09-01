import { useState } from "react";
import { Upload, Code, Copy, Check, Loader2 } from "lucide-react";
import Editor from "@monaco-editor/react";
import { csrfHeaders } from "@/lib/csrf";

export function AdminMedia() {
  const [activeTab, setActiveTab] = useState<"upload" | "generate">("upload");
  const [file, setFile] = useState<File | null>(null);
  const [code, setCode] = useState("import matplotlib.pyplot as plt\n\nplt.plot([1, 2, 3], [4, 5, 6])\nplt.savefig(\"output.png\")");
  const [loading, setLoading] = useState(false);
  const [resultUrl, setResultUrl] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpload = async () => {
    if (!file) return;
    setLoading(true);
    setError(null);
    setResultUrl(null);
    
    const formData = new FormData();
    formData.append("file", file);

    try {
      const res = await fetch("/api/instructor/media/upload", {
        method: "POST",
        headers: { ...csrfHeaders() },
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to upload");
      setResultUrl(data.url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const handleGenerate = async () => {
    setLoading(true);
    setError(null);
    setResultUrl(null);

    try {
      const res = await fetch("/api/instructor/media/generate", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...csrfHeaders() },
        body: JSON.stringify({ code }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to generate");
      setResultUrl(data.url);
    } catch (e: any) {
      setError(e.message);
    } finally {
      setLoading(false);
    }
  };

  const copyMarkdown = () => {
    if (resultUrl) {
      navigator.clipboard.writeText(`![Gráfico](${resultUrl})`);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="flex-1 bg-background min-h-screen">
      <div className="container mx-auto px-4 py-8 max-w-4xl">
        <h1 className="text-3xl font-bold font-serif mb-8 text-foreground">Gestor de Medios y Gráficos</h1>
        
        <div className="flex gap-4 mb-8">
          <button 
            className={`px-6 py-3 rounded-lg font-bold flex items-center gap-2 ${activeTab === "upload" ? "bg-terracotta text-white" : "bg-ivory text-warm-gray border border-cream-border"}`}
            onClick={() => setActiveTab("upload")}
          >
            <Upload size={18} /> Subir Imagen
          </button>
          <button 
            className={`px-6 py-3 rounded-lg font-bold flex items-center gap-2 ${activeTab === "generate" ? "bg-blue-600 text-white" : "bg-ivory text-warm-gray border border-cream-border"}`}
            onClick={() => setActiveTab("generate")}
          >
            <Code size={18} /> Generar con Python
          </button>
        </div>

        <div className="bg-background border border-cream-border p-6 rounded-xl shadow-sm mb-8">
          {activeTab === "upload" && (
            <div className="space-y-4">
              <p className="text-warm-gray">Sube una imagen PNG, JPEG, GIF o WebP desde tu computadora para alojarla en Koko.</p>
              <p className="text-sm text-muted-foreground">Tamaño máximo: 10 MB por imagen.</p>
              <input 
                type="file" 
                accept="image/png,image/jpeg,image/gif,image/webp"
                onChange={(e) => {
                  const selected = e.target.files?.[0] || null;
                  setResultUrl(null);
                  if (selected && selected.size > 10 * 1024 * 1024) {
                    setFile(null);
                    setError("El archivo supera el límite de 10 MB.");
                    e.target.value = "";
                    return;
                  }
                  setError(null);
                  setFile(selected);
                }}
                className="block w-full text-sm text-warm-gray file:mr-4 file:py-2 file:px-4 file:rounded-full file:border-0 file:text-sm file:font-semibold file:bg-terracotta/10 file:text-terracotta hover:file:bg-terracotta/20"
              />
              <button 
                onClick={handleUpload}
                disabled={!file || loading}
                className="bg-terracotta text-white px-6 py-2 rounded-lg font-bold disabled:opacity-50"
              >
                {loading ? <Loader2 className="animate-spin" /> : "Subir a la nube"}
              </button>
            </div>
          )}

          {activeTab === "generate" && (
            <div className="space-y-4">
              <p className="text-warm-gray">Escribe un script en Python (Matplotlib o Graphviz). Debes guardar el resultado como <code>output.png</code>. La marca de agua se añadirá automáticamente.</p>
              <div className="rounded-lg overflow-hidden border border-cream-border">
                <Editor 
                  height="400px" 
                  language="python" 
                  value={code} 
                  onChange={(v) => setCode(v || "")} 
                  theme="vs-dark" 
                  options={{ 
                    minimap: { enabled: false }, 
                    fontSize: 15,
                    fontFamily: "Cascadia Code, Fira Code, Consolas, 'Courier New', monospace"
                  }} 
                />
              </div>
              <button 
                onClick={handleGenerate}
                disabled={!code || loading}
                className="bg-blue-600 text-white px-6 py-2 rounded-lg font-bold disabled:opacity-50"
              >
                {loading ? <Loader2 className="animate-spin" /> : "Ejecutar y Generar"}
              </button>
            </div>
          )}
        </div>

        {error && (
          <div className="bg-red-50 text-red-600 p-4 rounded-lg mb-8 border border-red-100">
            {error}
          </div>
        )}

        {resultUrl && (
          <div className="bg-ivory border border-cream-border p-6 rounded-xl shadow-sm">
            <h3 className="text-xl font-bold mb-4">Resultado</h3>
            <img src={resultUrl} alt="Generated" className="max-w-full rounded-lg shadow-sm mb-4 border border-cream-border" />
            
            <div className="flex items-center gap-4">
              <input 
                type="text" 
                readOnly 
                value={`![Gráfico](${resultUrl})`} 
                className="flex-1 font-mono text-sm bg-gray-50 p-2 rounded border border-cream-border"
              />
              <button 
                onClick={copyMarkdown}
                className="flex items-center gap-2 px-4 py-2 bg-foreground text-white rounded font-bold hover:bg-gray-800"
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}
                {copied ? "Copiado" : "Copiar Markdown"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

