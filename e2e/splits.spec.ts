import { test, expect } from "@playwright/test";
test("saves the first placement once and keeps shared history across independently ordered Splits offline", async ({
  page,
  baseURL,
}) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
  await page.goto("/");
  await page.reload();
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  const name = page.getByLabel("Split name", { exact: true });
  await expect(name).toHaveValue("");
  const search = page.getByLabel("Find exercise");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await search.fill("Bench Press");
  await button("Create and add").click();
  await expect(name).toHaveValue("Unnamed 1");
  await page.reload();
  await expect(name).toHaveValue("Unnamed 1");
  await name.fill("Strength");
  await name.press("Enter");
  await search.fill("Deadlift");
  await button("Create and add").click();
  const rows = page.getByRole("listitem");
  await expect(rows).toHaveCount(2);
  await button("Duplicate").click();
  await expect(name).toHaveValue("Unnamed 1");
  await button("Options for Bench Press").click();
  await button("Move down").click();
  await expect(rows.first()).toContainText("Deadlift");
  await button("Bench Press").click();
  await page.getByLabel("Sets").fill("3");
  await page.getByLabel("Reps").fill("5");
  await page.getByLabel("Weight (kg)").fill("75");
  await button("Submit lift").click();
  await expect(page.getByText("75 kg")).toBeVisible();
  const selector = page.getByLabel("Saved splits");
  await selector.selectOption({ label: "Strength" });
  await expect(name).toHaveValue("Strength");
  await page.reload();
  await expect(name).toHaveValue("Strength");
  await expect(rows.first()).toContainText("Bench Press");
  await button("Options for Bench Press").click();
  await button("Remove").click();
  await expect(rows).toHaveCount(1);
  await selector.selectOption({ label: "Unnamed 1" });
  await expect(rows.first()).toContainText("Deadlift");
  await button("Bench Press").click();
  await expect(page.getByText("75 kg")).toBeVisible();
});
test("adds existing exercises to a new split, drags rows and confirms deletion", async ({
  page,
  request,
}) => {
  for (const name of ["Front squat", "Side raise"]) {
    expect((await request.post("/api/v1/exercises", { data: { name } })).ok()).toBeTruthy();
  }
  await page.goto("/");
  const button = (name: string) => page.getByRole("button", { name, exact: true });
  await button("New split").click({ timeout: 4000 });
  const search = page.getByLabel("Find exercise");
  for (const name of ["Front squat", "Side raise"]) {
    await search.fill(name.slice(0, 4));
    await button("Add " + name).click();
    await expect(search).toHaveValue("");
  }
  const rows = page.getByRole("listitem");
  await rows.last().dragTo(rows.first());
  await expect(rows.first()).toContainText("Side raise");
  await page.reload();
  await expect(rows.first()).toContainText("Side raise");
  await button("Delete split").click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("logged history");
  await button("Cancel").click();
  await expect(rows).toHaveCount(2);
  await button("Delete split").click();
  await dialog.getByRole("button", { name: "Delete split" }).click();
  await expect(page.getByLabel("Split name")).toHaveValue("");
  await expect(rows).toHaveCount(0);
});

test("dismisses deletion when another tab changes the current split", async ({
  page,
  context,
  request,
}) => {
  for (const name of ["Upper", "Lower"]) {
    const response = await request.post("/api/v1/splits", { data: { action: "create", name } });
    expect(response.ok()).toBeTruthy();
  }
  await page.goto("/");
  await page.getByRole("button", { name: "Delete split" }).click();
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Delete Lower?");

  const other = await context.newPage();
  await other.goto("/");
  await other.getByLabel("Saved splits").selectOption({ label: "Upper" });
  await expect(other.getByLabel("Split name")).toHaveValue("Upper");

  // Headless Chromium keeps both tabs visible.
  await page.evaluate(() => window.dispatchEvent(new Event("visibilitychange")));
  await expect(page.getByLabel("Split name")).toHaveValue("Upper");
  await expect(dialog).toBeHidden();
});

test("repeated placements share history but have separate lift forms", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New split" }).click();
  const search = page.getByLabel("Find exercise");
  await search.fill("Cable row");
  await page.getByRole("button", { name: "Create and add" }).click();
  await expect(search).toHaveValue("");
  await search.fill("Cable row");
  await page.getByRole("button", { name: "Add Cable row" }).click();

  const rows = page.getByRole("button", { name: "Cable row", exact: true });
  await rows.first().click();
  await page.getByLabel("Sets").fill("3");
  await page.getByLabel("Reps").fill("8");
  await page.getByLabel("Weight (kg)").fill("45");
  await page.getByRole("button", { name: "Submit lift" }).click();
  await expect(page.getByText("Entry saved.")).toBeVisible();
  await expect(page.getByText("45 kg")).toBeVisible();

  await rows.last().click();
  await expect(page.getByLabel("Sets")).toHaveValue("");
  await expect(page.getByLabel("Reps")).toHaveValue("");
  await expect(page.getByLabel("Weight (kg)")).toHaveValue("");
  await expect(page.getByText("Entry saved.")).toBeHidden();
  await expect(page.getByText("45 kg")).toBeVisible();
});
