const difficultyLabels: Record<string, string> = {
  easy: "Fácil",
  fácil: "Fácil",
  medium: "Intermedio",
  media: "Intermedio",
  normal: "Normal",
  intermediate: "Intermedio",
  hard: "Difícil",
  difícil: "Difícil",
};

const topicLabels: Record<string, string> = {
  pipes: "Tuberías",
  threads: "Hilos",
  shared_memory: "Memoria compartida",
  signals: "Señales",
};

export function formatLabDifficulty(value: string): string {
  const normalized = value.trim().toLocaleLowerCase("es-CO");
  return difficultyLabels[normalized] ?? (normalized ? normalized.charAt(0).toLocaleUpperCase("es-CO") + normalized.slice(1) : "Sin especificar");
}

export function formatLabTopic(value: string): string {
  return topicLabels[value.trim().toLocaleLowerCase("es-CO")] ?? value;
}

export function hoursUntil(date?: string): string {
  if (!date) return "Disponible pronto";
  const remainingMs = new Date(date).getTime() - Date.now();
  const hours = Math.max(1, Math.ceil(remainingMs / (60 * 60 * 1000)));
  return `Próximo parcial en ${hours} ${hours === 1 ? "hora" : "horas"}`;
}
