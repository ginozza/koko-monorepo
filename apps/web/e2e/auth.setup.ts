import { test as setup, expect } from "@playwright/test";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const AUTH_FILE_INSTRUCTOR = path.join(__dirname, ".auth", "instructor.json");
const AUTH_FILE_STUDENT = path.join(__dirname, ".auth", "student.json");

const INSTRUCTOR_EMAIL = process.env.E2E_INSTRUCTOR_EMAIL || "jsimancas+monitor@kokoacademy.xyz";
const INSTRUCTOR_PASSWORD = process.env.E2E_INSTRUCTOR_PASSWORD || "Monitor1234!dev";

setup("login as instructor", async ({ page }) => {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByRole("textbox", { name: "Correo" }).fill(INSTRUCTOR_EMAIL);
  await page.getByRole("textbox", { name: "Contraseña" }).fill(INSTRUCTOR_PASSWORD);
  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }),
    page.getByRole("button", { name: "Entrar" }).click(),
  ]);
  console.log(`Instructor logged in, URL: ${page.url()}`);
  await page.context().storageState({ path: AUTH_FILE_INSTRUCTOR });
});

setup("register and login as student", async ({ page, request }) => {
  // Create a fresh test student via API
  const ts = Date.now();
  const email = `e2e-student-${ts}@koko.dev`;
  const password = "E2ETest123!Secure";

  const regResp = await request.post("/api/auth/register", {
    data: {
      email,
      password,
      username: `e2e-student-${ts}`,
      birthDate: "2000-01-01",
      acceptedTerms: true,
      acceptedPrivacy: true,
    },
  });

  // 201 = created, 409 = already exists (rare with timestamp email)
  const created = regResp.status() === 201 || regResp.status() === 409;
  console.log(`Student register: ${regResp.status()} ${created ? "ok" : "FAILED"}: ${await regResp.text()}`);

  if (!created) {
    throw new Error(`Failed to create student: ${regResp.status()} ${await regResp.text()}`);
  }

  // Login via UI
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByRole("textbox", { name: "Correo" }).fill(email);
  await page.getByRole("textbox", { name: "Contraseña" }).fill(password);

  await Promise.all([
    page.waitForNavigation({ waitUntil: "domcontentloaded", timeout: 15000 }),
    page.getByRole("button", { name: "Entrar" }).click(),
  ]);

  // Students go to dashboard
  await expect(page).toHaveURL(/\/dashboard/, { timeout: 10000 });
  console.log(`Student logged in, URL: ${page.url()}`);

  await page.context().storageState({ path: AUTH_FILE_STUDENT });
});
