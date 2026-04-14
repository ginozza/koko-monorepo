import { describe, expect, it } from "vitest";

import { validateStrongPassword } from "@/lib/password";

describe("validateStrongPassword", () => {
  it("accepts a strong password", () => {
    const result = validateStrongPassword("Seguro1234!A");
    expect(result).toBeNull();
  });

  it("rejects short passwords", () => {
    const result = validateStrongPassword("Ab1!");
    expect(result).toContain("al menos 12");
  });

  it("rejects passwords without required character classes", () => {
    const result = validateStrongPassword("solominusculas1234");
    expect(result).toContain("mayúscula");
  });
});
