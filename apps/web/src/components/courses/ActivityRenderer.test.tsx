import { describe, it, expect } from "vitest";
import { stripLeadingTitle, getCleanStatement, normalizeText } from "./ActivityRenderer";

describe("Title deduplication helpers", () => {
  it("normalizes text by stripping accents, symbols, and whitespace", () => {
    expect(normalizeText("Introducción a Procesos")).toBe("introduccion a procesos");
    expect(normalizeText("¡Hola, Mundo!")).toBe("hola mundo");
    expect(normalizeText("  Fork & Exec()  ")).toBe("fork  exec");
  });

  it("strips leading H1-H4 markdown headings that match title", () => {
    expect(stripLeadingTitle("# Introducción\nContenido de la lectura", "Introducción")).toBe(
      "Contenido de la lectura"
    );
    expect(stripLeadingTitle("## Introducción a Procesos\n\nTexto explicativo", "Introducción a Procesos")).toBe(
      "Texto explicativo"
    );
    expect(stripLeadingTitle("### Manejo de Señales\nTexto", "Manejo de Señales")).toBe(
      "Texto"
    );
  });

  it("strips leading bold text that matches title", () => {
    expect(stripLeadingTitle("**Procesos en Linux**\n\nAquí explicamos...", "Procesos en Linux")).toBe(
      "Aquí explicamos..."
    );
  });

  it("strips plain text first line when it matches title", () => {
    expect(stripLeadingTitle("Hilos y Concurrencia\nDetalles del módulo", "Hilos y Concurrencia")).toBe(
      "Detalles del módulo"
    );
  });

  it("leaves content untouched when it does not match title", () => {
    const text = "Este texto no tiene el título al inicio.\nSigue normal.";
    expect(stripLeadingTitle(text, "Otro Título Totalmente Diferente")).toBe(text);
  });

  it("cleans duplicate statement when statement matches title", () => {
    expect(getCleanStatement("Ejercicio de Fork", "Ejercicio de Fork")).toBe("");
    expect(getCleanStatement("ejercicio de fork", "Ejercicio de Fork")).toBe("");
    expect(getCleanStatement("Implementa fork() en C", "Ejercicio de Fork")).toBe("Implementa fork() en C");
  });
});
