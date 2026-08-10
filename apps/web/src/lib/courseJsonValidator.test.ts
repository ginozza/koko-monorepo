import { describe, expect, it } from "vitest";
import { validateCourseJSON } from "@/lib/courseJsonValidator";

function makeCourse(overrides?: Record<string, unknown>): Record<string, unknown> {
  return {
    id: "test-course-1",
    title: "Curso de Prueba",
    subtitle: "Un curso para tests",
    domain: "test",
    tier: "base",
    status: "draft",
    level: "intermediate",
    createdBy: "tester",
    createdAt: new Date().toISOString(),
    classes: [{
      id: "class-1",
      title: "Clase 1",
      activities: [{
        id: "act-1",
        title: "Lectura de prueba",
        type: "reading",
        readingContent: "Contenido de prueba.",
      }],
    }],
    ...overrides,
  };
}

function makeMCQActivity(id: string, opts?: string[], correct?: number[]): Record<string, unknown> {
  return {
    id,
    title: "Pregunta MCQ",
    type: "mcq",
    options: opts || ["Opcion A", "Opcion B", "Opcion C", "Opcion D"],
    correctIndexes: correct || [0],
  };
}

describe("validateCourseJSON", () => {
  it("accepts a valid single course", () => {
    const result = validateCourseJSON(makeCourse());
    expect(result.ok).toBe(true);
  });

  it("accepts an array of courses", () => {
    const result = validateCourseJSON([makeCourse({ id: "a", title: "A" }), makeCourse({ id: "b", title: "B" })]);
    expect(result.ok).toBe(true);
  });

  it("rejects null", () => {
    const result = validateCourseJSON(null);
    expect(result.ok).toBe(false);
    expect(result.errors![0]).toContain("no es un objeto");
  });

  it("rejects a string", () => {
    const result = validateCourseJSON("hello");
    expect(result.ok).toBe(false);
    expect(result.errors![0]).toContain("no es un objeto");
  });

  it("rejects a number", () => {
    const result = validateCourseJSON(42);
    expect(result.ok).toBe(false);
    expect(result.errors![0]).toContain("no es un objeto");
  });

  it("rejects an empty array", () => {
    const result = validateCourseJSON([]);
    expect(result.ok).toBe(false);
    expect(result.errors![0]).toContain("ningun curso");
  });

  it("rejects missing id", () => {
    const result = validateCourseJSON(makeCourse({ id: undefined }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("id"))).toBe(true);
  });

  it("rejects missing title", () => {
    const result = validateCourseJSON(makeCourse({ title: undefined }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("title"))).toBe(true);
  });

  it("rejects empty title", () => {
    const result = validateCourseJSON(makeCourse({ title: "  " }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("title"))).toBe(true);
  });

  it("rejects missing domain", () => {
    const result = validateCourseJSON(makeCourse({ domain: undefined }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("domain"))).toBe(true);
  });

  it("rejects invalid status", () => {
    const result = validateCourseJSON(makeCourse({ status: "archived" }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("status"))).toBe(true);
  });

  it("rejects invalid tier", () => {
    const result = validateCourseJSON(makeCourse({ tier: "gold" }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("tier"))).toBe(true);
  });

  it("rejects invalid level", () => {
    const result = validateCourseJSON(makeCourse({ level: "PhD" }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("level"))).toBe(true);
  });

  it("rejects empty classes array", () => {
    const result = validateCourseJSON(makeCourse({ classes: [] }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("classes"))).toBe(true);
  });

  it("rejects classes not being an array", () => {
    const result = validateCourseJSON(makeCourse({ classes: "not-array" }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("classes"))).toBe(true);
  });

  it("rejects empty activities array", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("activities"))).toBe(true);
  });

  it("rejects invalid activity type", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "Test", type: "invalid_type" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("type"))).toBe(true);
  });

  it("rejects duplicate class ids", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [
        { id: "dup", title: "C1", activities: [{ id: "a1", title: "T", type: "reading" }] },
        { id: "dup", title: "C2", activities: [{ id: "a2", title: "T", type: "reading" }] },
      ],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("duplicado"))).toBe(true);
  });

  it("rejects duplicate activity ids within same class", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [
          { id: "dup", title: "A1", type: "reading" },
          { id: "dup", title: "A2", type: "reading" },
        ],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("duplicado"))).toBe(true);
  });

  // MCQ
  it("rejects mcq with fewer than 2 options", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [makeMCQActivity("a1", ["Sola"])] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("options"))).toBe(true);
  });

  it("rejects mcq with empty option string", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [makeMCQActivity("a1", ["", "B"])] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("vacia"))).toBe(true);
  });

  it("rejects mcq with out-of-range correctIndexes", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [makeMCQActivity("a1", ["A", "B"], [5])] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("fuera de rango"))).toBe(true);
  });

  it("rejects mcq with negative correctIndexes", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [makeMCQActivity("a1", ["A", "B"], [-1])] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("fuera de rango"))).toBe(true);
  });

  it("rejects mcq with empty correctIndexes", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [makeMCQActivity("a1", ["A", "B"], [])] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("correctIndexes"))).toBe(true);
  });

  // Matching
  it("rejects matching with fewer than 2 pairs", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [{
          id: "a1", title: "Matching", type: "matching",
          matchingPairs: [{ id: "p1", left: "L", right: "R" }],
        }],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("matchingPairs"))).toBe(true);
  });

  it("rejects matching with empty left", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [{
          id: "a1", title: "Matching", type: "matching",
          matchingPairs: [{ id: "p1", left: "", right: "R" }, { id: "p2", left: "L2", right: "R2" }],
        }],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("left"))).toBe(true);
  });

  // Code
  it("rejects code activity with empty testCases", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [{ id: "a1", title: "Code", type: "code", language: "python", testCases: [] }],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("testCases"))).toBe(true);
  });

  // Fill blank
  it("rejects fill_blank without blankAnswer", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "FB", type: "fill_blank" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("blankAnswer"))).toBe(true);
  });

  // Short answer
  it("rejects short_answer without shortAnswer", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "SA", type: "short_answer" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("shortAnswer"))).toBe(true);
  });

  // Output prediction
  it("rejects output_prediction without predictionCode", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "OP", type: "output_prediction", predictionOutput: "x" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("predictionCode"))).toBe(true);
  });

  // Exam
  it("rejects exam without examQuestions", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "Exam", type: "exam" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("examQuestions"))).toBe(true);
  });

  it("rejects exam question with bad correctIndex", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [{
          id: "a1", title: "Exam", type: "exam",
          examQuestions: [{ id: "q1", statement: "Q?", options: ["A", "B"], correctIndex: 5 }],
        }],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("correctIndex"))).toBe(true);
  });

  // Video
  it("rejects video without videoUrl or bunnyVideoId", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "Vid", type: "video" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("videoUrl"))).toBe(true);
  });

  it("accepts video with bunnyVideoId only", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "Vid", type: "video", bunnyVideoId: "abc123" }] }],
    }));
    expect(result.ok).toBe(true);
  });

  // Error message format
  it("produces contextual error messages with class and activity indices", () => {
    const result = validateCourseJSON(makeCourse({
      title: "Mi Curso",
      classes: [{
        id: "c1", title: "Clase 1",
        activities: [
          { id: "a1", title: "OK", type: "reading" },
          makeMCQActivity("a2", ["A", "B"], [5]),
        ],
      }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("Curso 'Mi Curso'") && e.includes("Clase 1") && e.includes("Actividad 2"))).toBe(true);
  });

  // Forward compat: extra fields ignored
  it("ignores unknown fields (forward compat)", () => {
    const result = validateCourseJSON(makeCourse({ extraField: "whatever", classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "T", type: "reading", unknownProp: 42 }] }] }));
    expect(result.ok).toBe(true);
  });

  // estimatedHours/completionXP type checks
  it("rejects negative estimatedHours", () => {
    const result = validateCourseJSON(makeCourse({ estimatedHours: -1 }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("estimatedHours"))).toBe(true);
  });

  it("rejects non-integer estimatedHours", () => {
    const result = validateCourseJSON(makeCourse({ estimatedHours: 3.5 }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("estimatedHours"))).toBe(true);
  });

  // true_false
  it("rejects true_false with non-boolean trueFalseAnswer", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{ id: "c1", title: "C1", activities: [{ id: "a1", title: "TF", type: "true_false", trueFalseAnswer: "yes" }] }],
    }));
    expect(result.ok).toBe(false);
    expect(result.errors!.some((e) => e.includes("trueFalseAnswer"))).toBe(true);
  });

  // Accepts cpp language
  it("accepts cpp language for code activities", () => {
    const result = validateCourseJSON(makeCourse({
      classes: [{
        id: "c1", title: "C1",
        activities: [{
          id: "a1", title: "Code C++", type: "code", language: "cpp",
          testCases: [{ id: "tc1", input: "", expectedOutput: "" }],
        }],
      }],
    }));
    expect(result.ok).toBe(true);
  });
});
