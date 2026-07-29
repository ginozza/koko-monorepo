import { useMemo } from "react";

function renderLine(line: string, key: number): JSX.Element {
  // Code blocks (handled separately)
  if (line.startsWith("```")) return <></>;

  // Headings
  if (line.startsWith("### ")) {
    return <h3 key={key} className="text-sm font-semibold mt-3 mb-1">{renderInline(line.slice(4))}</h3>;
  }
  if (line.startsWith("## ")) {
    return <h2 key={key} className="text-base font-bold mt-3 mb-1">{renderInline(line.slice(3))}</h2>;
  }
  if (line.startsWith("# ")) {
    return <h1 key={key} className="text-lg font-bold mt-3 mb-1">{renderInline(line.slice(2))}</h1>;
  }

  // Unordered list
  if (/^[-*]\s/.test(line)) {
    return <li key={key} className="ml-4 text-sm list-disc">{renderInline(line.replace(/^[-*]\s+/, ""))}</li>;
  }

  // Ordered list
  if (/^\d+\.\s/.test(line)) {
    return <li key={key} className="ml-4 text-sm list-decimal">{renderInline(line.replace(/^\d+\.\s+/, ""))}</li>;
  }

  // Horizontal rule
  if (line.trim() === "---" || line.trim() === "***") {
    return <hr key={key} className="my-2 border-border/30" />;
  }

  // Paragraph
  if (line.trim()) {
    return <p key={key} className="text-sm leading-relaxed">{renderInline(line)}</p>;
  }

  return <br key={key} />;
}

function renderInline(text: string): React.ReactNode {
  const parts: React.ReactNode[] = [];
  let remaining = text;
  let key = 0;

  // Process bold (**text**)
  while (remaining.length > 0) {
    const boldMatch = remaining.match(/\*\*(.+?)\*\*/);
    const italicMatch = remaining.match(/(?<!\*)\*(?!\*)(.+?)(?<!\*)\*(?!\*)/);
    const codeMatch = remaining.match(/`(.+?)`/);
    const linkMatch = remaining.match(/\[(.+?)\]\((.+?)\)/);

    type Match = { idx: number; type: string; render: () => React.ReactNode; len: number };

    const candidates: Match[] = [];
    if (boldMatch && boldMatch.index !== undefined) {
      candidates.push({ idx: boldMatch.index, type: "bold", len: boldMatch[0].length, render: () => <strong key={key++}>{boldMatch[1]}</strong> });
    }
    if (italicMatch && italicMatch.index !== undefined) {
      candidates.push({ idx: italicMatch.index, type: "italic", len: italicMatch[0].length, render: () => <em key={key++}>{italicMatch[1]}</em> });
    }
    if (codeMatch && codeMatch.index !== undefined) {
      candidates.push({ idx: codeMatch.index, type: "code", len: codeMatch[0].length, render: () => <code key={key++} className="bg-muted px-1 rounded text-xs font-mono">{codeMatch[1]}</code> });
    }
    if (linkMatch && linkMatch.index !== undefined) {
      candidates.push({ idx: linkMatch.index, type: "link", len: linkMatch[0].length, render: () => <a key={key++} href={linkMatch[2]} className="text-primary underline" target="_blank" rel="noopener">{linkMatch[1]}</a> });
    }

    candidates.sort((a, b) => a.idx - b.idx);

    if (candidates.length > 0) {
      const m = candidates[0];
      if (m.idx > 0) {
        parts.push(<span key={key++}>{remaining.slice(0, m.idx)}</span>);
      }
      parts.push(m.render());
      remaining = remaining.slice(m.idx + m.len);
    } else {
      parts.push(<span key={key++}>{remaining}</span>);
      break;
    }
  }

  return <>{parts}</>;
}

interface Props {
  content: string;
}

export function MarkdownRenderer({ content }: Props) {
  const elements = useMemo(() => {
    const lines = content.split("\n");
    const result: JSX.Element[] = [];
    let codeBlock: string[] = [];
    let inCode = false;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];

      if (line.startsWith("```")) {
        if (inCode) {
          result.push(
            <pre key={`code-${i}`} className="bg-muted/50 rounded-lg p-3 my-2 overflow-x-auto">
              <code className="text-xs font-mono whitespace-pre-wrap">{codeBlock.join("\n")}</code>
            </pre>
          );
          codeBlock = [];
        }
        inCode = !inCode;
        continue;
      }

      if (inCode) {
        codeBlock.push(line);
        continue;
      }

      result.push(renderLine(line, i));
    }

    // Unclosed code block
    if (codeBlock.length > 0) {
      result.push(
        <pre key="code-last" className="bg-muted/50 rounded-lg p-3 my-2 overflow-x-auto">
          <code className="text-xs font-mono whitespace-pre-wrap">{codeBlock.join("\n")}</code>
        </pre>
      );
    }

    return result;
  }, [content]);

  return <div className="space-y-0.5">{elements}</div>;
}
