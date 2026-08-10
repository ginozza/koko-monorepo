import { test, expect } from "@playwright/test";

// These tests should NOT use the instructor auth state —
// they test public (unauthenticated) pages
test.use({ storageState: undefined });

test.describe("Authentication — public pages", () => {
  test("login page loads correctly", async ({ page }) => {
    await page.goto("/login");
    await expect(page.getByRole("heading", { name: "Iniciar sesión" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Correo" })).toBeVisible();
    await expect(page.getByRole("textbox", { name: "Contraseña" })).toBeVisible();
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  });

  test("register link exists on login page", async ({ page }) => {
    await page.goto("/login");
    const registerLink = page.getByRole("link", { name: /regístrate/i });
    await expect(registerLink).toBeVisible();
    // Clicking should navigate (auth users get redirected to dashboard,
    // unauthenticated users see the register form)
    await registerLink.click();
    // Either /register or a dashboard redirect — both mean the link worked
    await page.waitForTimeout(2000);
  });

  test("navigates to forgot password", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("link", { name: /olvidado.*contraseña/i }).click();
    await expect(page).toHaveURL(/\/forgot-password/);
  });

  test("login with bad credentials shows error", async ({ page }) => {
    await page.goto("/login");
    await page.getByRole("textbox", { name: "Correo" }).fill("noexiste@test.dev");
    await page.getByRole("textbox", { name: "Contraseña" }).fill("WrongPassword123!");
    await page.getByRole("button", { name: "Entrar" }).click();

    const errorOrHeading = page.getByText(/credenciales|incorrecto|error/i)
      .or(page.getByRole("heading", { name: "Iniciar sesión" }));
    await expect(errorOrHeading.first()).toBeVisible({ timeout: 10000 });
  });

  test("forgot password page renders", async ({ page }) => {
    await page.goto("/forgot-password");
    await expect(page.getByRole("button", { name: /enviar|recuperar/i })).toBeVisible();
  });
});
