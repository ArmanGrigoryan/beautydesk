import { expect, test } from "@playwright/test";

// Demo workflow: book a manicure with a qualified stylist, see it in admin, slot disappears, cancel reopens it.
function nextWednesday() {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() + 21);
  while (d.getUTCDay() !== 3) d.setUTCDate(d.getUTCDate() + 1);
  return d.toISOString().slice(0, 10);
}
const date = nextWednesday();
const email = `e2e-${Date.now()}@example.com`;

test("customer books, admin sees it, slot is blocked, cancel reopens", async ({ page, browser }) => {
  await page.goto("/en/book");
  await page.getByLabel("Classic manicure").check();
  // Only the nail-qualified stylist is offered for a manicure.
  await expect(page.getByLabel("Sofie Claes")).toHaveCount(0);
  await expect(page.getByLabel("Noor Haddad")).toHaveCount(0);
  await page.getByLabel("Lena Vermeer").check();
  await page.getByLabel("Choose a date").fill(date);
  const slot = page.getByRole("button", { name: "14:00" });
  await expect(slot).toBeVisible();
  await slot.click();
  await page.getByLabel("Full name").fill("E2E Customer");
  await page.getByLabel("Email").fill(email);
  await page.getByRole("button", { name: "Confirm booking" }).click();

  await expect(page.getByRole("heading", { name: "Booking confirmed" })).toBeVisible();
  const bookingUrl = page.url();

  // Slot is now blocked (and overlapping ones too) for the same stylist.
  await page.goto("/en/book");
  await page.getByLabel("Classic manicure").check();
  await page.getByLabel("Lena Vermeer").check();
  await page.getByLabel("Choose a date").fill(date);
  await expect(page.getByRole("button", { name: "09:00" })).toBeVisible();
  await expect(page.getByRole("button", { name: "14:00", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "14:30", exact: true })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "15:00", exact: true })).toBeVisible();

  // Owner sees it in the admin bookings list.
  const ctx = await browser.newContext();
  const admin = await ctx.newPage();
  await admin.goto("/en/login");
  await admin.getByLabel("Email").fill("owner@beautydesk.demo");
  await admin.getByLabel("Password").fill("demo1234");
  await admin.getByRole("button", { name: "Sign in" }).click();
  await expect(admin.getByRole("heading", { name: "Dashboard" })).toBeVisible();
  await admin.goto(`/en/admin/bookings?q=${encodeURIComponent(email)}`);
  await expect(admin.getByText(email)).toBeVisible();
  await ctx.close();

  // Customer cancels with the private link; slot reopens.
  await page.goto(bookingUrl);
  await page.getByRole("button", { name: "Cancel booking" }).click();
  await page.getByRole("button", { name: "Yes, cancel" }).click();
  await expect(page.getByTestId("status")).toHaveText("Cancelled");
  await page.goto("/en/book");
  await page.getByLabel("Classic manicure").check();
  await page.getByLabel("Lena Vermeer").check();
  await page.getByLabel("Choose a date").fill(date);
  await expect(page.getByRole("button", { name: "14:00", exact: true })).toBeVisible();
});

test("admin area redirects signed-out visitors and is not indexable", async ({ page }) => {
  await page.goto("/en/admin/bookings");
  await expect(page).toHaveURL(/\/en\/login/);
  const robots = await page.request.get("/robots.txt");
  expect(await robots.text()).toContain("Disallow: /*/admin");
});

test("pages exist in all three languages", async ({ page }) => {
  for (const [lang, h1] of [["en", "Calm, careful, beautiful."], ["nl", "Rustig, zorgvuldig, mooi."], ["fr", "Calme, soigné, beau."]]) {
    await page.goto(`/${lang}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(h1);
    await expect(page.locator("html")).toHaveAttribute("lang", lang);
  }
});
