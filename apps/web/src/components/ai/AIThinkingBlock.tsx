import { useState } from "react";
import { ChevronDown, ChevronRight } from "lucide-react";

interface Props {
  content: string;
  isStreaming?: boolean;
}

export function AIThinkingBlock({ content, isStreaming }: Props) {
  const [open, setOpen] = useState(isStreaming);

  if (!content && !isStreaming) return null;

  return (
    <div className="my-1">
      <button
        onClick={() => setOpen(!open)}
        className="flex items-center gap-1.5 text-[11px] text-muted-foreground/50 hover:text-muted-foreground/70 transition"
      >
        {open ? (
          <ChevronDown className="h-3 w-3 shrink-0" />
        ) : (
          <ChevronRight className="h-3 w-3 shrink-0" />
        )}
        <span>Razonamiento{isStreaming ? "..." : ""}</span>
      </button>
      {open && (
        <p className="mt-1 text-[11px] text-muted-foreground/40 whitespace-pre-wrap leading-relaxed pl-5">
          {content}
          {isStreaming && <span className="animate-pulse ml-0.5">▊</span>}
        </p>
      )}
    </div>
  );
}
