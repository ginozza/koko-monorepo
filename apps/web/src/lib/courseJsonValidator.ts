const ACTIVITY_TYPES = new Set([
  "reading", "mcq", "true_false", "fill_blank", "short_answer",
  "output_prediction", "matching", "code", "lab", "video",
  "exam", "project",
]);

const COURSE_STATUSES = new Set(["draft", "pending", "published"]);
const TIER_TYPES = new Set(["base", "pro"]);
const LEVELS = new Set(["Principiante", "Intermedio", "Avanzado", "beginner", "intermediate", "advanced"]);
const CODE_LANGS = new Set(["python", "c", "cpp", "c++"]);

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === "object" && v !== null && !Array.isArray(v);
}

function isStr(v: unknown): v is string { return typeof v === "string"; }
function isNonEmptyStr(v: unknown): v is string { return typeof v === "string" && v.trim().length > 0; }
function isInt(v: unknown): v is number { return typeof v === "number" && Number.isInteger(v); }
function isBool(v: unknown): v is boolean { return typeof v === "boolean"; }

function isStrArray(v: unknown): v is string[] {
  return Array.isArray(v) && v.every((x) => typeof x === "string");
}

function ctx(courseTitle: string, clsIdx?: number, actIdx?: number): string {
  const c = `Curso '${courseTitle || "sin titulo"}'`;
  const cl = clsIdx !== undefined ? `, Clase ${clsIdx + 1}` : "";
  const a = actIdx !== undefined ? `, Actividad ${actIdx + 1}` : "";
  return c + cl + a;
}

export type ImportValidationResult =
  | { ok: true; courses: Record<string, unknown>[] }
  | { ok: false; errors: string[] };

export function validateCourseJSON(input: unknown): ImportValidationResult {
  const errors: string[] = [];

  const candidates: unknown[] = Array.isArray(input) ? input : [input];
  if (candidates.length === 0) {
    return { ok: false, errors: ["El archivo no contiene ningun curso."] };
  }

  for (let i = 0; i < candidates.length; i++) {
    const c = candidates[i];
    if (!isRecord(c)) {
      errors.push(`Curso #${i + 1}: no es un objeto JSON valido.`);
      continue;
    }
    validateCourse(c, i, errors);
  }

  if (errors.length > 0) return { ok: false, errors };
  return { ok: true, courses: candidates as Record<string, unknown>[] };
}

function validateCourse(c: Record<string, unknown>, index: number, errors: string[]) {
  const title = isStr(c.title) ? c.title : `#${index + 1}`;
  const prefix = `Curso '${title}'`;

  if (!isNonEmptyStr(c.id)) errors.push(`${prefix}: 'id' es requerido y debe ser texto.`);
  if (!isNonEmptyStr(c.title)) errors.push(`${prefix}: 'title' es requerido y debe ser texto.`);
  if (!isNonEmptyStr(c.domain)) errors.push(`${prefix}: 'domain' es requerido y debe ser texto.`);
  if (c.subtitle !== undefined && !isStr(c.subtitle)) errors.push(`${prefix}: 'subtitle' debe ser texto.`);
  if (c.videoUrl !== undefined && !isStr(c.videoUrl)) errors.push(`${prefix}: 'videoUrl' debe ser texto.`);

  if (!isNonEmptyStr(c.status) || !COURSE_STATUSES.has(c.status)) {
    errors.push(`${prefix}: 'status' debe ser: draft, pending o published.`);
  }
  if (!isNonEmptyStr(c.tier) || !TIER_TYPES.has(c.tier)) {
    errors.push(`${prefix}: 'tier' debe ser: base o pro.`);
  }
  if (c.level !== undefined && (!isStr(c.level) || !LEVELS.has(c.level))) {
    errors.push(`${prefix}: 'level' no es valido (Principiante, Intermedio, Avanzado, beginner, intermediate, advanced).`);
  }

  if (c.estimatedHours !== undefined && (!isInt(c.estimatedHours) || c.estimatedHours < 0)) {
    errors.push(`${prefix}: 'estimatedHours' debe ser un numero >= 0.`);
  }
  if (c.completionXP !== undefined && (!isInt(c.completionXP) || c.completionXP < 0)) {
    errors.push(`${prefix}: 'completionXP' debe ser un numero >= 0.`);
  }

  if (c.createdBy !== undefined && !isStr(c.createdBy)) errors.push(`${prefix}: 'createdBy' debe ser texto.`);
  if (c.createdAt !== undefined && !isStr(c.createdAt)) errors.push(`${prefix}: 'createdAt' debe ser texto.`);
  if (c.coMonitors !== undefined && !isStr(c.coMonitors)) errors.push(`${prefix}: 'coMonitors' debe ser texto.`);

  if (c.whatYouWillLearn !== undefined && !isStrArray(c.whatYouWillLearn)) {
    errors.push(`${prefix}: 'whatYouWillLearn' debe ser un arreglo de texto.`);
  }
  if (c.skills !== undefined && !isStrArray(c.skills)) {
    errors.push(`${prefix}: 'skills' debe ser un arreglo de texto.`);
  }

  if (!Array.isArray(c.classes) || c.classes.length === 0) {
    errors.push(`${prefix}: 'classes' es requerido y no puede estar vacio.`);
    return;
  }

  const seenClassIds = new Set<string>();
  for (let ci = 0; ci < c.classes.length; ci++) {
    const cls = c.classes[ci];
    if (!isRecord(cls)) {
      errors.push(`${ctx(title, ci)}: no es un objeto JSON valido.`);
      continue;
    }
    validateClass(cls, title, ci, seenClassIds, errors);
  }
}

function validateClass(
  cls: Record<string, unknown>,
  courseTitle: string,
  clsIdx: number,
  seenIds: Set<string>,
  errors: string[],
) {
  const prefix = ctx(courseTitle, clsIdx);

  if (!isNonEmptyStr(cls.id)) errors.push(`${prefix}: 'id' es requerido y debe ser texto.`);
  else if (seenIds.has(cls.id)) errors.push(`${prefix}: 'id' duplicado '${cls.id}'.`);
  else seenIds.add(cls.id);

  if (!isNonEmptyStr(cls.title)) errors.push(`${prefix}: 'title' es requerido y debe ser texto.`);
  if (cls.summary !== undefined && !isStr(cls.summary)) errors.push(`${prefix}: 'summary' debe ser texto.`);

  if (!Array.isArray(cls.activities) || cls.activities.length === 0) {
    errors.push(`${prefix}: 'activities' es requerido y no puede estar vacio.`);
    return;
  }

  const seenActIds = new Set<string>();
  for (let ai = 0; ai < cls.activities.length; ai++) {
    const act = cls.activities[ai];
    if (!isRecord(act)) {
      errors.push(`${ctx(courseTitle, clsIdx, ai)}: no es un objeto JSON valido.`);
      continue;
    }
    validateActivity(act, courseTitle, clsIdx, ai, seenActIds, errors);
  }
}

function validateActivity(
  act: Record<string, unknown>,
  courseTitle: string,
  clsIdx: number,
  actIdx: number,
  seenIds: Set<string>,
  errors: string[],
) {
  const prefix = ctx(courseTitle, clsIdx, actIdx);

  if (!isNonEmptyStr(act.id)) errors.push(`${prefix}: 'id' es requerido y debe ser texto.`);
  else if (seenIds.has(act.id)) errors.push(`${prefix}: 'id' duplicado '${act.id}'.`);
  else seenIds.add(act.id);

  if (!isNonEmptyStr(act.title)) errors.push(`${prefix}: 'title' es requerido y debe ser texto.`);

  if (!isNonEmptyStr(act.type) || !ACTIVITY_TYPES.has(act.type)) {
    errors.push(`${prefix}: 'type' no es valido o falta (${[...ACTIVITY_TYPES].join(", ")}).`);
    return;
  }

  if (act.prompt !== undefined && !isStr(act.prompt)) errors.push(`${prefix}: 'prompt' debe ser texto.`);
  if (act.estimatedMinutes !== undefined && (!isInt(act.estimatedMinutes) || act.estimatedMinutes < 0)) {
    errors.push(`${prefix}: 'estimatedMinutes' debe ser un numero >= 0.`);
  }

  switch (act.type) {
    case "mcq": return validateMCQ(act, prefix, errors);
    case "true_false": return validateTrueFalse(act, prefix, errors);
    case "fill_blank": return validateFillBlank(act, prefix, errors);
    case "short_answer": return validateShortAnswer(act, prefix, errors);
    case "output_prediction": return validateOutputPrediction(act, prefix, errors);
    case "matching": return validateMatching(act, prefix, errors);
    case "code":
    case "lab": return validateCode(act, prefix, errors);
    case "exam": return validateExam(act, prefix, errors);
    case "video": return validateVideo(act, prefix, errors);
    default:
      break; // reading, project — no type-specific checks
  }
}

function validateMCQ(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (!Array.isArray(act.options) || act.options.length < 2) {
    errors.push(`${prefix}: 'options' debe ser un arreglo con al menos 2 opciones.`);
    return;
  }
  for (let i = 0; i < act.options.length; i++) {
    if (!isNonEmptyStr(act.options[i])) {
      errors.push(`${prefix}: la opcion ${i + 1} esta vacia.`);
    }
  }
  const optCount = act.options.length;
  if (!Array.isArray(act.correctIndexes) || act.correctIndexes.length === 0) {
    errors.push(`${prefix}: 'correctIndexes' es requerido y no puede estar vacio.`);
    return;
  }
  for (let i = 0; i < act.correctIndexes.length; i++) {
    const idx = act.correctIndexes[i];
    if (!isInt(idx)) {
      errors.push(`${prefix}: correctIndexes[${i}]='${idx}' no es un numero entero.`);
    } else if (idx < 0 || idx >= optCount) {
      errors.push(`${prefix}: correctIndexes[${i}]=${idx} fuera de rango (${optCount} opciones).`);
    }
  }
}

function validateTrueFalse(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (act.trueFalseAnswer !== undefined && !isBool(act.trueFalseAnswer)) {
    errors.push(`${prefix}: 'trueFalseAnswer' debe ser booleano.`);
  }
}

function validateFillBlank(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (!isStr(act.blankAnswer)) {
    errors.push(`${prefix}: 'blankAnswer' es requerido y debe ser texto.`);
  }
}

function validateShortAnswer(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (!isStr(act.shortAnswer)) {
    errors.push(`${prefix}: 'shortAnswer' es requerido y debe ser texto.`);
  }
}

function validateOutputPrediction(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (!isStr(act.predictionCode)) {
    errors.push(`${prefix}: 'predictionCode' es requerido y debe ser texto.`);
  }
  if (!isStr(act.predictionOutput)) {
    errors.push(`${prefix}: 'predictionOutput' es requerido y debe ser texto.`);
  }
}

function validateMatching(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (!Array.isArray(act.matchingPairs) || act.matchingPairs.length < 2) {
    errors.push(`${prefix}: 'matchingPairs' debe ser un arreglo con al menos 2 pares.`);
    return;
  }
  const seenPairIds = new Set<string>();
  for (let i = 0; i < act.matchingPairs.length; i++) {
    const pair = act.matchingPairs[i];
    if (!isRecord(pair)) {
      errors.push(`${prefix}: matchingPairs[${i}] no es un objeto valido.`);
      continue;
    }
    if (!isNonEmptyStr(pair.id)) errors.push(`${prefix}: matchingPairs[${i}].id es requerido.`);
    else if (seenPairIds.has(pair.id)) errors.push(`${prefix}: matchingPairs[${i}].id duplicado '${pair.id}'.`);
    else seenPairIds.add(pair.id);
    if (!isNonEmptyStr(pair.left)) errors.push(`${prefix}: matchingPairs[${i}].left esta vacio.`);
    if (!isNonEmptyStr(pair.right)) errors.push(`${prefix}: matchingPairs[${i}].right esta vacio.`);
  }
}

function validateCode(act: Record<string, unknown>, prefix: string, errors: string[]) {
  if (act.language !== undefined && (!isStr(act.language) || !CODE_LANGS.has(act.language.toLowerCase()))) {
    errors.push(`${prefix}: 'language' no es valido (python, c, cpp, c++).`);
  }
  if (!Array.isArray(act.testCases) || act.testCases.length === 0) {
    errors.push(`${prefix}: 'testCases' es requerido y no puede estar vacio.`);
    return;
  }
  const seenTcIds = new Set<string>();
  for (let i = 0; i < act.testCases.length; i++) {
    const tc = act.testCases[i];
    if (!isRecord(tc)) {
      errors.push(`${prefix}: testCases[${i}] no es un objeto valido.`);
      continue;
    }
    if (!isNonEmptyStr(tc.id)) errors.push(`${prefix}: testCases[${i}].id es requerido.`);
    else if (seenTcIds.has(tc.id)) errors.push(`${prefix}: testCases[${i}].id duplicado '${tc.id}'.`);
    else seenTcIds.add(tc.id);
    if (!isStr(tc.input)) errors.push(`${prefix}: testCases[${i}].input debe ser texto.`);
    if (!isStr(tc.expectedOutput)) errors.push(`${prefix}: testCases[${i}].expectedOutput debe ser texto.`);
  }
}

function validateExam(act: Record<string, unknown>, prefix: string, errors: string[]) {
  const examMode = act.examMode;
  if (examMode !== undefined && examMode !== "mcq" && examMode !== "code") {
    errors.push(`${prefix}: 'examMode' debe ser 'mcq' o 'code'.`);
    return;
  }
  if (examMode === "code") {
    return validateCode(act, prefix, errors);
  }
  // Default: mcq
  if (!Array.isArray(act.examQuestions) || act.examQuestions.length === 0) {
    errors.push(`${prefix}: 'examQuestions' es requerido y no puede estar vacio.`);
    return;
  }
  const seenEqIds = new Set<string>();
  for (let i = 0; i < act.examQuestions.length; i++) {
    const eq = act.examQuestions[i];
    if (!isRecord(eq)) {
      errors.push(`${prefix}: examQuestions[${i}] no es un objeto valido.`);
      continue;
    }
    if (!isNonEmptyStr(eq.id)) errors.push(`${prefix}: examQuestions[${i}].id es requerido.`);
    else if (seenEqIds.has(eq.id)) errors.push(`${prefix}: examQuestions[${i}].id duplicado '${eq.id}'.`);
    else seenEqIds.add(eq.id);
    if (!isNonEmptyStr(eq.statement)) errors.push(`${prefix}: examQuestions[${i}].statement esta vacio.`);
    if (!Array.isArray(eq.options) || eq.options.length < 2) {
      errors.push(`${prefix}: examQuestions[${i}].options debe tener al menos 2 opciones.`);
    } else {
      for (let oi = 0; oi < eq.options.length; oi++) {
        if (!isNonEmptyStr(eq.options[oi])) errors.push(`${prefix}: examQuestions[${i}].options[${oi}] esta vacia.`);
      }
      if (!isInt(eq.correctIndex) || eq.correctIndex < 0 || eq.correctIndex >= eq.options.length) {
        errors.push(`${prefix}: examQuestions[${i}].correctIndex=${eq.correctIndex} fuera de rango (${eq.options.length} opciones).`);
      }
    }
  }
}

function validateVideo(act: Record<string, unknown>, prefix: string, errors: string[]) {
  const hasVideoUrl = isNonEmptyStr(act.videoUrl);
  const hasBunnyId = isNonEmptyStr(act.bunnyVideoId);
  if (!hasVideoUrl && !hasBunnyId) {
    errors.push(`${prefix}: se requiere 'videoUrl' o 'bunnyVideoId'.`);
  }
}
