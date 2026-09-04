import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import ActivityRenderer, { stripLeadingTitle, getCleanStatement, normalizeText } from "./ActivityRenderer";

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

describe("Mark as complete and advance safely", () => {
  it("calls onComplete and onAdvance safely when clicking 'Marcar como completado'", async () => {
    const onComplete = vi.fn();
    const onAdvance = vi.fn();

    const activity = {
      id: "act-reading-1",
      title: "Introducción a Sistemas Operativos",
      type: "reading" as const,
      statement: "Lee atentamente los conceptos clave.",
      readingContent: "# Introducción\nConceptos de SO",
    };

    render(
      <ActivityRenderer
        activity={activity}
        completed={false}
        onComplete={onComplete}
        onAdvance={onAdvance}
      />
    );

    const button = screen.getByRole("button", { name: /marcar como completado/i });
    expect(button).toBeDefined();

    // Click once
    fireEvent.click(button);

    // Repeated clicks immediately after must be ignored due to lock/disabled
    fireEvent.click(button);
    fireEvent.click(button);

    expect(onComplete).toHaveBeenCalledTimes(1);
    expect(onComplete).toHaveBeenCalledWith("act-reading-1", 100);

    // Wait for the smooth advance transition
    await waitFor(() => {
      expect(onAdvance).toHaveBeenCalledTimes(1);
    }, { timeout: 1000 });
  });

  it("does not show 'Marcar como completado' if activity is already completed", () => {
    const onComplete = vi.fn();
    const onAdvance = vi.fn();

    const activity = {
      id: "act-reading-2",
      title: "Memoria Virtual",
      type: "reading" as const,
      statement: "Lectura sobre paginación.",
    };

    render(
      <ActivityRenderer
        activity={activity}
        completed={true}
        onComplete={onComplete}
        onAdvance={onAdvance}
      />
    );

    expect(screen.queryByRole("button", { name: /marcar como completado/i })).toBeNull();
  });
});
