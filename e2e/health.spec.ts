import { test, expect } from "@playwright/test";

test("production page uses only local resources and recovers after a failed check", async ({
  page,
  baseURL,
}) => {
  const external: string[] = [];
  await page.route("**/*", (route) => {
    if (new URL(route.request().url()).origin === baseURL) return route.continue();
    external.push(route.request().url());
    return route.abort();
  });
  await page.goto("/status");
  await expect(page.getByRole("heading")).toHaveText("All systems ready");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  await page.route("**/api/v1/health", (route) => route.abort(), { times: 1 });
  await page.getByRole("button", { name: "Check again" }).click();
  await expect(page.getByRole("heading")).toHaveText("Connection unavailable");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(page.getByRole("heading")).toHaveText("All systems ready");
  expect(external).toEqual([]);
});

test("production has no docs and keeps API errors separate from SPA routes", async ({
  request,
}) => {
  for (const path of ["/docs", "/docs/json", "/api/v1/missing"]) {
    const response = await request.get(path, { headers: { accept: "text/html" } });
    expect(response.status()).toBe(404);
    expect((await response.json()).error.code).toBe("NOT_FOUND");
  }
});
