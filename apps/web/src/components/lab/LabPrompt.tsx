import { Fragment, type ReactNode } from "react";
import katex from "katex";
import "katex/dist/katex.min.css";

type PromptBlock =
  | { type: "heading"; level: 2 | 3 | 4; text: string }
  | { type: "paragraph"; text: string }
  | { type: "list"; ordered: boolean; items: string[] }
  | { type: "code"; language: string; code: string }
  | { type: "math"; expression: string }
  | { type: "table"; rows: string[][] };

const normalizePrompt = (prompt: string) => prompt.replace(/\r/g, "").trim();
const listPattern = /^(?:[-*+]\s+|\d+[.)]\s+)/;
const tableSeparatorPattern = /^\|?\s*:?-{3,}:?\s*(?:\|\s*:?-{3,}:?\s*)+\|?$/;

function math(expression: string, displayMode = false): ReactNode {
  try {
    return <span className={displayMode ? "block overflow-x-auto py-2 text-center" : "inline-block align-middle"} dangerouslySetInnerHTML={{ __html: katex.renderToString(expression, { displayMode, throwOnError: false, strict: "ignore" }) }} />;
  } catch {
    return <code>{expression}</code>;
  }
}

function inlineMarkdown(text: string, tone: "default" | "inverse"): ReactNode[] {
  return text.split(/(\$[^$\n]+\$|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*)/g).filter(Boolean).map((part, index) => {
    if (part.startsWith("$") && part.endsWith("$")) return <Fragment key={index}>{math(part.slice(1, -1))}</Fragment>;
    if (part.startsWith("**") && part.endsWith("**")) return <strong key={index}>{part.slice(2, -2)}</strong>;
    if (part.startsWith("`") && part.endsWith("`")) return <code key={index} className={`rounded px-1.5 py-0.5 font-mono text-[0.86em] ${tone === "inverse" ? "bg-white/10 text-white" : "bg-muted text-foreground"}`}>{part.slice(1, -1)}</code>;
    if (part.startsWith("*") && part.endsWith("*")) return <em key={index}>{part.slice(1, -1)}</em>;
    return <Fragment key={index}>{part}</Fragment>;
  });
}

function tableCells(line: string) {
  return line.trim().replace(/^\||\|$/g, "").split("|").map((cell) => cell.trim());
}

function parsePrompt(prompt: string): PromptBlock[] {
  const lines = normalizePrompt(prompt).split("\n");
  const blocks: PromptBlock[] = [];
  let index = 0;

  while (index < lines.length) {
    const line = lines[index].trim();
    if (!line) { index++; continue; }
    if (line.startsWith("```")) {
      const language = line.slice(3).trim();
      const code: string[] = [];
      index++;
      while (index < lines.length && !lines[index].trim().startsWith("```")) code.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ type: "code", language, code: code.join("\n") });
      continue;
    }
    if (line === "$$") {
      const expression: string[] = [];
      index++;
      while (index < lines.length && lines[index].trim() !== "$$") expression.push(lines[index++]);
      if (index < lines.length) index++;
      blocks.push({ type: "math", expression: expression.join(" ") });
      continue;
    }
    const singleLineMath = line.match(/^\$\$(.+)\$\$$/);
    if (singleLineMath) { blocks.push({ type: "math", expression: singleLineMath[1] }); index++; continue; }
    const heading = line.match(/^(#{1,3})\s+(.+)$/);
    if (heading) {
      blocks.push({ type: "heading", level: Math.min(heading[1].length + 1, 4) as 2 | 3 | 4, text: heading[2] });
      index++;
      continue;
    }
    if (line.includes("|") && index + 1 < lines.length && tableSeparatorPattern.test(lines[index + 1].trim())) {
      const rows = [tableCells(line)];
      index += 2;
      while (index < lines.length && lines[index].trim().includes("|")) rows.push(tableCells(lines[index++].trim()));
      blocks.push({ type: "table", rows });
      continue;
    }
    if (listPattern.test(line)) {
      const ordered = /^\d+[.)]\s+/.test(line);
      const items: string[] = [];
      while (index < lines.length && listPattern.test(lines[index].trim()) && /^\d+[.)]\s+/.test(lines[index].trim()) === ordered) {
        items.push(lines[index].trim().replace(/^(?:[-*+]\s+|\d+[.)]\s+)/, ""));
        index++;
      }
      blocks.push({ type: "list", ordered, items });
      continue;
    }
    const paragraph: string[] = [line];
    index++;
    while (index < lines.length) {
      const next = lines[index].trim();
      if (!next || next.startsWith("```") || next === "$$" || /^(#{1,3}\s+|[-*+]\s+|\d+[.)]\s+)/.test(next)) break;
      paragraph.push(next);
      index++;
    }
    blocks.push({ type: "paragraph", text: paragraph.join(" ") });
  }
  return blocks;
}

export function LabPrompt({ prompt, className = "", tone = "default" }: { prompt: string; className?: string; tone?: "default" | "inverse" }) {
  const isInverse = tone === "inverse";
  const bodyClass = isInverse ? "text-gray-300" : "text-muted-foreground";

  return <div className={`space-y-4 ${className}`}>
    {parsePrompt(prompt).map((block, index) => {
      if (block.type === "heading") {
        const Heading = `h${block.level}` as "h2" | "h3" | "h4";
        return <Heading key={index} className={`font-semibold tracking-tight ${isInverse ? "text-white" : "text-foreground"}`}>{inlineMarkdown(block.text, tone)}</Heading>;
      }
      if (block.type === "list") {
        const List = block.ordered ? "ol" : "ul";
        return <List key={index} className={`${block.ordered ? "list-decimal" : "list-disc"} space-y-1.5 pl-5 text-sm leading-relaxed ${bodyClass}`}>{block.items.map((item, itemIndex) => <li key={itemIndex}>{inlineMarkdown(item, tone)}</li>)}</List>;
      }
      if (block.type === "code") return <pre key={index} className={`overflow-x-auto rounded-lg border p-4 text-sm leading-relaxed ${isInverse ? "border-white/10 bg-black/25 text-gray-100" : "border-border/60 bg-muted/45 text-foreground"}`}><code>{block.code}</code></pre>;
      if (block.type === "math") return <div key={index} className={bodyClass}>{math(block.expression, true)}</div>;
      if (block.type === "table") return <div key={index} className="overflow-x-auto rounded-lg border border-border/60"><table className="w-full text-left text-sm"><thead className="bg-muted/60 text-foreground"><tr>{block.rows[0].map((cell, cellIndex) => <th key={cellIndex} className="px-3 py-2 font-semibold">{inlineMarkdown(cell, tone)}</th>)}</tr></thead><tbody>{block.rows.slice(1).map((row, rowIndex) => <tr key={rowIndex} className="border-t border-border/60">{row.map((cell, cellIndex) => <td key={cellIndex} className={`px-3 py-2 align-top ${bodyClass}`}>{inlineMarkdown(cell, tone)}</td>)}</tr>)}</tbody></table></div>;
      return <p key={index} className={`text-sm leading-7 ${bodyClass}`}>{inlineMarkdown(block.text, tone)}</p>;
    })}
  </div>;
}
