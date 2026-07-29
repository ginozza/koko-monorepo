import type { ChatMessage } from "@/hooks/useAIChat";
import { MarkdownRenderer } from "./MarkdownRenderer";
import { AIThinkingBlock } from "./AIThinkingBlock";
import { FileText, CheckCircle2 } from "lucide-react";

interface Props {
  message: ChatMessage;
}

export function AIMessageBubble({ message }: Props) {
  const isUser = message.role === "user";

  if (message.type === "file-upload") {
    let info: { name: string; pages: number; chars: number } | null = null;
    try { info = JSON.parse(message.content); } catch { /* ignore */ }
    if (!info) return null;

    const isPDF = info.name.toLowerCase().endsWith(".pdf");
    return (
      <div className="flex justify-start my-3">
        <div className="inline-flex items-center gap-3 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5">
          <CheckCircle2 className="h-4 w-4 text-emerald-400 shrink-0" />
          <div>
            <p className="text-sm font-medium text-emerald-300 flex items-center gap-1.5">
              <FileText className="h-3.5 w-3.5" />
              <span className="truncate max-w-[200px]">{info.name}</span>
            </p>
            <p className="text-xs text-emerald-400/70">
              {isPDF ? `${info.pages} páginas` : "Markdown"} &middot; {info.chars.toLocaleString()} caracteres
            </p>
          </div>
        </div>
      </div>
    );
  }

  const displayContent = isUser
    ? message.content
    : stripThinkingTags(message.content);

  return (
    <div className={`flex ${isUser ? "justify-end" : "justify-start"}`}>
      <div className="max-w-[85%]">
        {!isUser && message.thinking && (
          <AIThinkingBlock content={message.thinking} />
        )}
        <div
          className={`rounded-2xl px-4 py-2.5 text-sm ${
            isUser
              ? "bg-primary text-primary-foreground rounded-br-md"
              : "bg-muted/60 text-foreground rounded-bl-md"
          }`}
        >
          {isUser ? (
            <span className="whitespace-pre-wrap">{displayContent}</span>
          ) : (
            <MarkdownRenderer content={displayContent} />
          )}
        </div>
      </div>
    </div>
  );
}

function stripThinkingTags(text: string): string {
  return text
    .replace(/<thinking>[\s\S]*?<\/thinking>/g, "")
    .replace(/<output>/g, "")
    .replace(/<\/output>/g, "")
    .trim();
}
