import { test, expect } from "@playwright/test";
import { setUp, axeViolations } from "./helpers.js";

// The "spots left" and "free" filters are pills, but still real checkboxes:
// they work from the keyboard, announce their state and pass the accessibility checks.
const text = { en: ["Only events with spots left", "Free events only"] };

test("the filter pills work with the keyboard and keep their state in the address", async ({ page }) => {
  await setUp(page, { lang: "en" });
  await page.goto("/events");
  const spots = page.getByRole("checkbox", { name: text.en[0] });
  const free = page.getByRole("checkbox", { name: text.en[1] });
  await expect(spots).not.toBeChecked();

  await spots.focus();
  await page.keyboard.press("Space");
  await expect(spots).toBeChecked();
  await expect(page).toHaveURL(/open=1/);

  await free.focus();
  await page.keyboard.press("Space");
  await expect(free).toBeChecked();
  await expect(page).toHaveURL(/free=1/);

  await page.keyboard.press("Space");
  await expect(free).not.toBeChecked();
  expect(await axeViolations(page)).toEqual([]);
});

test("the filter pills are easy to tap on a phone", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 780 });
  await setUp(page, { lang: "en" });
  await page.goto("/events");
  for (const label of text.en) {
    const box = await page.getByText(label, { exact: true }).boundingBox();
    expect(box.height).toBeGreaterThanOrEqual(40);
  }
});
