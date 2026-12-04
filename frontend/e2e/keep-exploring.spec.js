import { test, expect } from "@playwright/test";
import { setUp, clubs } from "./helpers.js";

// Someone who is not logged in presses Join Club, lands on the log in form,
// and changes their mind. They can get back to what they were looking at
// without using the browser's back button.
const text = {
  en: { join: "Join Club", back: "Not now, keep exploring", home: "Go to the home page", signUp: "Sign up", logIn: "Log in" },
  ne: { join: "क्लबमा सामेल हुनुहोस्", back: "अहिले होइन, हेर्न जारी राख्नुहोस्", home: "गृहपृष्ठमा जानुहोस्", signUp: "साइन अप", logIn: "लग इन" },
};

async function openClubAndJoin(page, s) {
  await page.goto(`/clubs?club=${clubs[0]._id}`);
  await page.getByRole("dialog").getByRole("button", { name: s.join, exact: true }).click();
}

for (const lang of ["en", "ne"]) {
  test.describe(lang, () => {
    const s = text[lang];

    test("Join Club, then keep exploring, returns to the Clubs page", async ({ page }) => {
      await setUp(page, { lang });
      await openClubAndJoin(page, s);
      await expect(page).toHaveURL(/\/login$/);
      await page.getByRole("button", { name: s.back }).click();
      await expect(page).toHaveURL(/\/clubs\?club=/);
    });

    test("the log in form opened directly offers the home page", async ({ page }) => {
      await setUp(page, { lang });
      await page.goto("/login");
      await page.getByRole("button", { name: s.home }).click();
      await expect(page).toHaveURL(/\/$/);
    });

    test("going from log in to sign up still goes back to where they started", async ({ page }) => {
      await setUp(page, { lang });
      await openClubAndJoin(page, s);
      await expect(page).toHaveURL(/\/login$/);
      await page.getByRole("main").getByRole("link", { name: s.signUp }).click();
      await expect(page).toHaveURL(/\/register$/);
      await page.getByRole("button", { name: s.back }).click();
      await expect(page).toHaveURL(/\/clubs\?club=/);
    });
  });
}
