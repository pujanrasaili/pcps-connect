import { test, expect } from "@playwright/test";
import { setUp, admin } from "./helpers.js";

// An error shown on a page follows the language chosen *now*, not the one that
// was active when the request failed.
test("a load error changes language when the language is switched", async ({ page }) => {
  await setUp(page, { lang: "en", role: "admin" });
  await page.route("**/api/admin/users", (route) =>
    route.fulfill({ status: 500, contentType: "application/json", body: "{}" }),
  );
  // Switching language saves it on the account; the server answers with the user.
  await page.route("**/api/auth/profile", (route) =>
    route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ user: { ...admin, language: "ne" } }) }),
  );
  await page.goto("/admin");
  await expect(page.getByRole("alert").filter({ hasText: "Failed to load users" })).toBeVisible();

  await page.getByRole("button", { name: /नेपाली/ }).first().click();
  await expect(page.getByRole("alert").filter({ hasText: "प्रयोगकर्ता" })).toBeVisible();
});
