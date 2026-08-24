export function labPromptSummary(prompt: string): string {
  const lines = prompt.replace(/\r/g, "").split("\n");
  const paragraph: string[] = [];
  let inCodeBlock = false;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (line.startsWith("```")) {
      inCodeBlock = !inCodeBlock;
      continue;
    }
    if (!line || inCodeBlock || /^(#{1,3}\s+|[-*+]\s+)/.test(line)) continue;
    paragraph.push(line);
  }

  const plainText = paragraph.join(" ")
    .replace(/(\*\*|`|\*)/g, "")
    .replace(/\$\$?([^$]+)\$\$?/g, "$1")
    .replace(/\\(times|cdot)/g, "×")
    .replace(/\\pi/g, "π")
    .replace(/\\[a-zA-Z]+/g, "")
    .replace(/\s+/g, " ").trim();
  if (!plainText) return "Abre el parcial para consultar el enunciado completo.";

  const sentenceEnd = plainText.search(/(?<=[.!?])\s/);
  const summary = sentenceEnd >= 0 ? plainText.slice(0, sentenceEnd + 1) : plainText;
  return summary.length > 220 ? `${summary.slice(0, 217).trimEnd()}…` : summary;
}
