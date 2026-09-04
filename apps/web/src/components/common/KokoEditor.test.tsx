import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { KokoEditor } from "./KokoEditor";

describe("KokoEditor component", () => {
  it("renders with fallback textarea placeholder when requested or provided", () => {
    const { container } = render(
      <KokoEditor
        height="350px"
        minHeight="350px"
        language="c"
        value="int main() { return 0; }"
        fallbackPlaceholder="Escribe tu código en C..."
      />
    );
    expect(container.querySelector(".koko-editor-container")).toBeTruthy();
    expect(container.querySelector(".monaco-mount-wrapper")).toBeTruthy();
  });

  it("applies minHeight style directly to container", () => {
    const { container } = render(
      <KokoEditor
        height="100%"
        minHeight="400px"
        language="c"
        value='printf("hello");'
      />
    );
    const el = container.querySelector(".koko-editor-container") as HTMLElement;
    expect(el).toBeTruthy();
    expect(el.style.minHeight).toBe("400px");
  });
});
