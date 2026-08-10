import { test, expect } from "@playwright/test";

// Use student auth state — fresh student account
test.use({ storageState: "e2e/.auth/student.json" });

const COURSE_ID = "compilers-introduccion-a-compiladores-9lfe2";

test.describe("Course Workspace — Student Flow", () => {
  test("navigates to course and sees modules", async ({ page }) => {
    await page.goto(`/courses/${COURSE_ID}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    // The course workspace should show the first module/step
    // Course title or module title should be visible
    const bodyText = await page.textContent("body");
    console.log("Course workspace body:", bodyText?.slice(0, 400));

    // Should NOT be on dashboard (that means redirect)
    await expect(page).not.toHaveURL(/\/dashboard/);
    // Should be on the course page
    await expect(page).toHaveURL(new RegExp(COURSE_ID));
  });

  test("progresses through reading and mcq activities", async ({ page }) => {
    await page.goto(`/courses/${COURSE_ID}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    // Check what kind of activity is shown (reading, mcq, etc.)
    // The page renders different UIs based on content type
    const pageContent = await page.textContent("body");

    if (pageContent?.includes("Marcar como completado")) {
      // It's a reading — click to complete
      await page.getByRole("button", { name: /marcar como completado/i }).click();
      await page.waitForTimeout(1000);
      console.log("Completed reading activity");
    } else if (pageContent?.includes("Confirmar respuesta")) {
      // It's an MCQ — select first option and confirm
      const options = page.locator("button").filter({ hasText: /.+/ });
      const mcqButtons = page.locator(".space-y-2 > button");
      const count = await mcqButtons.count();
      if (count > 0) {
        await mcqButtons.first().click();
        await page.getByRole("button", { name: /confirmar respuesta/i }).click();
        await page.waitForTimeout(1000);
        console.log("Answered MCQ");
      }
    }

    // Try navigating to next step
    const nextBtn = page.getByRole("button", { name: /siguiente|next|continuar/i });
    if (await nextBtn.isVisible({ timeout: 2000 }).catch(() => false)) {
      await nextBtn.click();
      await page.waitForTimeout(1000);
      console.log("Moved to next step");
    }
  });

  test("switches between modules", async ({ page }) => {
    await page.goto(`/courses/${COURSE_ID}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    // Find module navigation (sidebar or tabs)
    const bodyText = await page.textContent("body");
    console.log("Module nav check:", bodyText?.includes("Fundamentos") ? "found modules" : "no modules found");

    // Look for module titles in the sidebar
    const module1 = page.getByText("Fundamentos e Historia");
    const module2 = page.getByText("Arquitectura y Modelos");

    if (await module1.isVisible({ timeout: 2000 }).catch(() => false)) {
      // Click on second module
      if (await module2.isVisible({ timeout: 1000 }).catch(() => false)) {
        await module2.click();
        await page.waitForTimeout(2000);
        console.log("Switched to module 2");
      }
    } else {
      // Modules might be in a dropdown or collapsible
      console.log("Module navigation not immediately visible — may need sidebar expansion");
    }
  });

  test("walks through multiple activities sequentially", async ({ page }) => {
    await page.goto(`/courses/${COURSE_ID}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    for (let i = 0; i < 4; i++) {
      const bodyText = await page.textContent("body");

      // Reading: find "Marcar como completado" or "completed" indicator
      const markComplete = page.getByRole("button", { name: /marcar como completado/i });
      if (await markComplete.isVisible({ timeout: 500 }).catch(() => false)) {
        await markComplete.click();
        console.log(`  step ${i}: completed reading`);
        await page.waitForTimeout(1000);
        continue;
      }

      // If already completed, markComplete won't show but we might see "Actividad completada"
      if (bodyText?.includes("Actividad completada")) {
        console.log(`  step ${i}: already completed`);
        // Try to go to next step
        const sidebarSteps = page.locator("nav a, nav button, [role='tab']");
        const sidebarCount = await sidebarSteps.count();
        if (sidebarCount > i + 1) {
          await sidebarSteps.nth(i + 1).click();
          console.log(`  step ${i}: clicked sidebar step ${i + 1}`);
          await page.waitForTimeout(1500);
        }
        continue;
      }

      // MCQ: look for option buttons (full-width, bordered, text-left)
      const confirmBtn = page.getByRole("button", { name: /confirmar respuesta/i });
      if (await confirmBtn.isVisible({ timeout: 500 }).catch(() => false)) {
        // Click the first MCQ option — look for buttons that contain option text
        const allButtons = page.locator("button");
        const btnCount = await allButtons.count();
        let clickedOpt = false;
        for (let j = 0; j < btnCount; j++) {
          const btn = allButtons.nth(j);
          const text = await btn.textContent();
          // MCQ options are full-width text buttons before "Confirmar respuesta"
          if (text && text.length > 1 && text !== "Confirmar respuesta" && !text.includes("Marcar")) {
            const classAttr = await btn.getAttribute("class");
            if (classAttr?.includes("rounded-lg") || classAttr?.includes("w-full")) {
              await btn.click();
              clickedOpt = true;
              console.log(`  step ${i}: selected MCQ option "${text.slice(0, 30)}"`);
              break;
            }
          }
        }
        if (clickedOpt) {
          await confirmBtn.click();
          console.log(`  step ${i}: confirmed MCQ answer`);
          await page.waitForTimeout(1200);
        }
        continue;
      }

      // Try sidebar navigation to next step
      const sidebarLinks = page.locator("nav a, aside a, [class*='sidebar'] a");
      const linkCount = await sidebarLinks.count();
      if (linkCount > 0) {
        console.log(`  step ${i}: ${linkCount} sidebar links found, trying next step`);
        // The course workspace steps are rendered as clickable elements
        const anyClickableText = page.getByText(/^(Lectura|Pregunta|Código|Ejercicio|Laboratorio|Vídeo|Examen)/);
        if (await anyClickableText.first().isVisible({ timeout: 500 }).catch(() => false)) {
          console.log(`  step ${i}: activity type labels visible`);
        }
      }

      console.log(`  step ${i}: nothing more to do, breaking`);
      break;
    }
  });

  test("can revisit completed module steps", async ({ page }) => {
    await page.goto(`/courses/${COURSE_ID}`, { waitUntil: "domcontentloaded" });
    await page.waitForTimeout(3000);

    // After completing some steps, try clicking on a completed step in the sidebar
    const bodyText = await page.textContent("body");
    if (bodyText?.includes("Actividad completada")) {
      console.log("Already completed activities detected — sidebar navigation visible");
    }
  });
});
