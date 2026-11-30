import { expect, test } from "@playwright/test";

test("a visitor without a session sees the public page and a way in", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("heading", { name: "Sign in as somebody" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Sign in" })).toHaveAttribute(
    "href",
    "/auth/sign-in?return_to=/reports",
  );
});

test("a protected page sends a visitor without a session to sign in", async ({ request }) => {
  const response = await request.get("/me", { maxRedirects: 0 });

  expect(response.status()).toBeGreaterThanOrEqual(300);
  expect(response.status()).toBeLessThan(400);
  expect(response.headers()["location"]).toContain("/auth/sign-in");
});

test("the public page sets no cookie and shows no token", async ({ request }) => {
  const response = await request.get("/");

  expect(response.headers()["set-cookie"]).toBeUndefined();
  expect(await response.text()).not.toMatch(/access_token|Bearer /);
});

test("the theme switch keeps the choice and sends the reader back", async ({ request }) => {
  const response = await request.post("/theme", {
    form: { theme: "dark" },
    headers: { Referer: "https://app.acme.test/" },
    maxRedirects: 0,
  });

  expect(response.status()).toBe(303);
  expect(response.headers()["location"]).toBe("/");
  expect(response.headers()["set-cookie"]).toContain("acme_theme=dark");
});
