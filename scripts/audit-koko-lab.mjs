import fs from "node:fs";
import path from "node:path";

const workspace = process.cwd();
const sourceRoot = path.join(workspace, "koko-lab-base", "OS", "Src");
const catalogSQL = fs.readFileSync(path.join(workspace, "update_lab.sql"), "utf8");
const jsonStart = catalogSQL.indexOf("[{");
const jsonEnd = catalogSQL.lastIndexOf("]') ON CONFLICT");

if (jsonStart < 0 || jsonEnd < 0) {
  throw new Error("Could not locate the Koko Lab catalog payload.");
}

const seededCatalog = JSON.parse(catalogSQL.slice(jsonStart, jsonEnd + 1));
// 000029 removes two folder-level duplicates whose source scans describe the
// same thread partial as another canonical entry.
const catalog = seededCatalog.filter((challenge) => !(
  (challenge.id === "box_blur" && challenge.topic === "shared_memory") ||
  challenge.id === "code_analyzer"
));
const catalogBySource = new Map(
  catalog.map((challenge) => [
    challenge.id === "box_blur"
      ? "box_blur_" + challenge.topic
      : challenge.id,
    challenge,
  ]),
);

const sourceToChallenge = {
  "pipes/AI_models": "ai-models-pipes",
  "pipes/bird_nests": "bird_nests",
  "pipes/blum_blum": "blum_blum",
  "pipes/brotherhood_of_pipes": "brotherhood_of_pipes",
  "pipes/jump_and_vowels": "jump_and_vowels",
  "pipes/key_words": "key_words",
  "pipes/matrix_mult": "matrix_mult",
  "pipes/matrix_vector": "matrix_vector_pipes",
  "pipes/n_children_and_pipes": "n_children_and_pipes",
  "pipes/pi": "pi-pipes",
  "pipes/ring_pipes": "ring_pipes",
  "pipes/secuence_two": "secuence_two",
  "pipes/secuence_with_pipes": "secuence_with_pipes",
  "pipes/System_V_FIFOS": "system-v-fifos-router",
  "pipes/technical_sp_request": "technical_sp_request",
  "shared_memory/box_blur": "box_blur_threads",
  "shared_memory/code_analyzer": "embedded_systems",
  "shared_memory/deep_fakes": "deep_fakes",
  "shared_memory/fired": "fired",
  "shared_memory/gates": "gates",
  "shared_memory/genetic_alg_with_signals": "genetic_alg_with_signals",
  "shared_memory/pollution": "pollution",
  "shared_memory/search": "search",
  "shared_memory/snail_matrix": "snail_matrix",
  "shared_memory/VM": "VM",
  "signals/class_gp1": "class_gp1",
  "signals/class_gp2": "class_gp2",
  "signals/gpt_1": "gpt_1",
  "signals/gpt_2": "gpt_2",
  "signals/problem1": "signals-problem1",
  "signals/problem2": "signals-problem2",
  "signals/work_1": "work_1",
  "signals/work_2": "work_2",
  "signals/work_3": "work_3",
  "signals/workshop": "workshop",
  "threads/ADN_threads": "ADN_threads",
  "threads/box_blur": "box_blur_threads",
  "threads/embedded_systems": "embedded_systems",
  "threads/jacobi": "jacobi",
  "threads/monte_carlo": "monte_carlo",
  "threads/norm_vector": "norm_vector",
};

const sourceDirectories = [];
for (const area of fs.readdirSync(sourceRoot)) {
  const areaPath = path.join(sourceRoot, area);
  if (!fs.statSync(areaPath).isDirectory()) continue;
  for (const partial of fs.readdirSync(areaPath)) {
    const partialPath = path.join(areaPath, partial);
    if (fs.statSync(partialPath).isDirectory()) {
      sourceDirectories.push(area + "/" + partial);
    }
  }
}

const failures = [];
for (const sourceDirectory of sourceDirectories) {
  const challengeID = sourceToChallenge[sourceDirectory];
  if (!challengeID) {
    failures.push("No catalog mapping for source partial: " + sourceDirectory);
    continue;
  }

  const challenge = catalogBySource.get(challengeID);
  if (!challenge) {
    failures.push("Catalog entry missing for source partial: " + sourceDirectory);
    continue;
  }

  if (!challenge.prompt.trim() || !challenge.starter_code.trim()) {
    failures.push("Incomplete transcription: " + challengeID);
  }
  if (!challenge.validation_script.includes("gcc")) {
    failures.push("Missing compiler validator: " + challengeID);
  }
}

for (const [sourceDirectory, challengeID] of Object.entries(sourceToChallenge)) {
  if (!sourceDirectories.includes(sourceDirectory)) {
    failures.push("Mapped source directory is absent: " + sourceDirectory);
  }
  if (!catalogBySource.has(challengeID)) {
    failures.push("Mapped catalog entry is absent: " + challengeID);
  }
}

const webSource = path.join(workspace, "apps", "web", "src");
const sourceReference = /koko-lab-base|sourceScans/i;
const pending = [webSource];
while (pending.length) {
  const current = pending.pop();
  for (const entry of fs.readdirSync(current, { withFileTypes: true })) {
    const entryPath = path.join(current, entry.name);
    if (entry.isDirectory()) {
      pending.push(entryPath);
      continue;
    }
    if (/\.(?:ts|tsx|css)$/i.test(entry.name) && sourceReference.test(fs.readFileSync(entryPath, "utf8"))) {
      failures.push("Web source must not reference an original scan: " + path.relative(workspace, entryPath));
    }
  }
}

if (failures.length) {
  console.error(failures.join("\n"));
  process.exit(1);
}

console.log(
  "Audit passed: " + sourceDirectories.length +
    " source folders mapped to " + catalog.length +
    " canonical partials with a starter and compiler validator.",
);
