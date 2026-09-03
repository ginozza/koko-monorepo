import React, { useState, useEffect, useRef } from "react";
import Editor, { EditorProps, OnMount } from "@monaco-editor/react";
import { Loader2, AlertCircle, RefreshCw } from "lucide-react";

export interface KokoEditorProps extends Omit<EditorProps, "theme"> {
  theme?: string;
  minHeight?: string;
  fallbackPlaceholder?: string;
}

export const KokoEditor: React.FC<KokoEditorProps> = ({
  height = "100%",
  minHeight = "280px",
  language = "c",
  value = "",
  onChange,
  options,
  onMount,
  loading,
  fallbackPlaceholder = "Escribe tu código aquí...",
  ...props
}) => {
  const [loadFailed, setLoadFailed] = useState(false);
  const [key, setKey] = useState(0);
  const timeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isMountedRef = useRef(false);

  useEffect(() => {
    isMountedRef.current = false;
    // Fall back to clean textarea if Monaco cannot mount within 10 seconds
    timeoutRef.current = setTimeout(() => {
      if (!isMountedRef.current) {
        setLoadFailed(true);
      }
    }, 10000);

    return () => {
      if (timeoutRef.current) clearTimeout(timeoutRef.current);
    };
  }, [key]);

  const handleMount: OnMount = (editor, monaco) => {
    isMountedRef.current = true;
    if (timeoutRef.current) clearTimeout(timeoutRef.current);
    if (onMount) onMount(editor, monaco);
  };

  const handleRetry = () => {
    setLoadFailed(false);
    setKey((k) => k + 1);
  };

  const handleTextareaKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Tab") {
      e.preventDefault();
      const target = e.currentTarget;
      const start = target.selectionStart;
      const end = target.selectionEnd;
      const currentVal = target.value;
      const newVal = currentVal.substring(0, start) + "  " + currentVal.substring(end);
      if (onChange) onChange(newVal, {} as any);
      setTimeout(() => {
        target.selectionStart = target.selectionEnd = start + 2;
      }, 0);
    }
  };

  const defaultFontFamily = "'JetBrains Mono', 'Cascadia Code', 'Fira Code', Menlo, Monaco, Consolas, monospace";

  const mergedOptions = {
    minimap: { enabled: false },
    fontSize: 14,
    lineNumbers: "on" as const,
    automaticLayout: true,
    scrollBeyondLastLine: false,
    tabSize: 2,
    fontFamily: defaultFontFamily,
    fontLigatures: true,
    cursorBlinking: "smooth" as const,
    smoothScrolling: true,
    ...options,
  };

  const defaultLoading = (
    <div className="flex h-full w-full min-h-[200px] items-center justify-center bg-[#1e1e1e] text-xs text-muted-foreground">
      <Loader2 className="mr-2 h-4 w-4 animate-spin text-primary" /> Cargando editor de código...
    </div>
  );

  if (loadFailed) {
    return (
      <div className="flex h-full w-full flex-col bg-[#1e1e1e] text-zinc-100 rounded-md border border-border/50 p-2" style={{ minHeight }}>
        <div className="flex items-center justify-between border-b border-white/10 pb-2 mb-2 text-xs text-amber-400/90">
          <div className="flex items-center gap-1.5">
            <AlertCircle className="h-3.5 w-3.5 text-amber-400" />
            <span>Modo básico activado (puedes programar y enviar normalmente)</span>
          </div>
          <button
            type="button"
            onClick={handleRetry}
            className="flex items-center gap-1 text-[11px] text-zinc-400 hover:text-white px-2 py-0.5 rounded bg-white/5 hover:bg-white/10 transition"
          >
            <RefreshCw className="h-3 w-3" /> Reintentar Monaco
          </button>
        </div>
        <textarea
          value={value}
          onChange={(e) => onChange && onChange(e.target.value, {} as any)}
          onKeyDown={handleTextareaKeyDown}
          placeholder={fallbackPlaceholder}
          spellCheck={false}
          className="flex-1 w-full bg-transparent resize-none outline-none font-mono text-sm leading-relaxed text-zinc-200 p-2"
          style={{ fontFamily: defaultFontFamily }}
        />
      </div>
    );
  }

  return (
    <Editor
      key={key}
      height={height}
      language={language}
      value={value}
      onChange={onChange}
      theme="vs-dark"
      onMount={handleMount}
      loading={loading || defaultLoading}
      options={mergedOptions}
      {...props}
    />
  );
};
