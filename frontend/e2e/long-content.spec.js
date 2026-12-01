import { test, expect } from "@playwright/test";
import { setUp } from "./helpers.js";

// Real people type long names. On a small phone, nothing may spill sideways and
// the category label must stay clear of the date badge on an event card.
const WORD = "Extraordinarily".repeat(5);
const club = (n) => ({
  _id: `c${n}`.padEnd(24, "0"),
  name: n === 1 ? "Patan College Of Professional Studies Computer Science And Information Technology Students Society" : `${WORD}${n}`,
  category: "Technology",
  description: "word ".repeat(80),
  memberCount: 1234567,
  leaders: [],
});
const event = (n) => ({
  _id: `e${n}`.padEnd(24, "0"),
  title: n === 1 ? "An Unreasonably Long Event Title About The Annual Inter-College Programming Contest And Open Source Showcase 2026" : `${WORD}${n}`,
  description: "x",
  date: new Date(Date.now() + n * 864e5).toISOString(),
  location: "Main Auditorium",
  capacity: 100,
  registeredCount: 9,
  category: "Workshop, Technology, Career & Professional Growth",
  price: "Free",
  club: club(1),
  averageRating: 0,
  ratingCount: 0,
});

async function withLongContent(page) {
  await page.route("**/api/**", (route) => {
    if (route.request().resourceType() === "document") return route.fallback();
    const path = new URL(route.request().url()).pathname;
    const body = path.endsWith("/clubs") ? { clubs: [club(1), club(2)] } : path.endsWith("/events") ? { events: [event(1), event(2)] } : null;
    return body ? route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(body) }) : route.fallback();
  });
}

for (const [path, shown] of [["/clubs", /Patan College Of Professional Studies Computer/], ["/events", /An Unreasonably Long Event Title/]]) {
  test(`${path} does not scroll sideways with very long names`, async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });
    await setUp(page, { lang: "en" });
    await withLongContent(page);
    await page.goto(path);
    await expect(page.getByText(shown).first()).toBeVisible();
    const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(extra).toBeLessThanOrEqual(0);
  });
}

test("an event's category label stays clear of its date badge", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await setUp(page, { lang: "en" });
  await withLongContent(page);
  await page.goto("/events");
  const badge = page.locator("[title^='Workshop, Technology']").first();
  await expect(badge).toBeVisible();
  const label = await badge.boundingBox();
  const card = badge.locator("xpath=ancestor::div[contains(@class,'relative')][1]");
  const date = await card.locator("div.rounded-xl").first().boundingBox();
  expect(label.x).toBeGreaterThanOrEqual(date.x + date.width);
});

test("the dashboard does not scroll sideways when a club the student leads has a very long name", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await setUp(page, { lang: "en", role: "user" });
  await withLongContent(page);
  await page.goto("/dashboard");
  await expect(page.getByText(/Patan College Of Professional Studies Computer/).first()).toBeVisible();
  const extra = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  expect(extra).toBeLessThanOrEqual(0);
});
