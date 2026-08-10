import { test, expect } from "@playwright/test";

test.use({ storageState: "e2e/.auth/instructor.json" });

test.describe("Content Management", () => {
  test("page loads and shows course list tab", async ({ page }) => {
    await page.goto("/instructor/content", { waitUntil: "domcontentloaded" });
    // Wait for auth check and course list to load
    await page.waitForTimeout(3000);

    // The page should have rendered (not null due to auth)
    const bodyText = await page.textContent("body");
    console.log("Body text preview:", bodyText?.slice(0, 500));

    // Check basic elements
    await expect(page.getByText("Mis cursos")).toBeVisible({ timeout: 10000 });
  });

  test("create tab renders form", async ({ page }) => {
    await page.goto("/instructor/content", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    await page.getByText("Crear curso").click();
    await expect(page.getByText("Crear nuevo curso")).toBeVisible({ timeout: 5000 });
    await expect(page.getByText("Titulo del curso")).toBeVisible();
  });

  test("can switch between tabs", async ({ page }) => {
    await page.goto("/instructor/content", { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(2000);

    // Create tab
    await page.getByText("Crear curso").click();
    await expect(page.getByText("Crear nuevo curso")).toBeVisible();

    // Back to courses
    await page.getByText("Mis cursos").click();
    await page.waitForTimeout(500);
  });
});
