import { expect, test } from "@playwright/test";

test("logs only on submission and keeps history separate through cancellation, confirmation and reload", async ({
  page,
  baseURL,
}) => {
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === baseURL ? route.continue() : route.abort(),
  );
  await page.goto("/exercises");
  await page.evaluate(() => window.dispatchEvent(new Event("offline")));
  for (const name of ["Squat", "Overhead press"]) {
    await page.getByLabel("Exercise name").fill(name);
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await expect(page.getByRole("heading", { name, exact: true })).toBeVisible();
  }
  await page.getByLabel("Sets").fill("3");
  await page.getByLabel("Reps").fill("8");
  await page.getByLabel("Weight (kg)").fill("60.125");
  await expect(page.getByText(/No entries yet/)).toBeVisible();
  const submit = page.getByRole("button", { name: "Submit lift" });
  await submit.click();
  const rows = page.locator("tbody tr");
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText("60.125 kg");
  const date = await page.evaluate(() => new Date().toLocaleDateString("sv-SE"));
  await expect(rows.first()).toContainText(date);
  await submit.dblclick();
  await expect(page.getByRole("dialog")).toHaveCount(1);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(rows).toHaveCount(1);
  await submit.click();
  await page.getByRole("button", { name: "Add entry" }).dblclick();
  await expect(rows).toHaveCount(2);
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.getByRole("button", { name: "Squat" }).click();
  await expect(page.getByText(/No entries yet/)).toBeVisible();
  await page.getByRole("button", { name: "Overhead press" }).click();
  await page.reload();
  await expect(rows).toHaveCount(2);
});

test("legacy exercise links open the selected exercise in the archive", async ({
  page,
  request,
}) => {
  const response = await request.post("/api/v1/exercises", { data: { name: "Reverse fly" } });
  expect(response.ok()).toBeTruthy();
  const { id } = await response.json();
  await page.goto("/?exercise=" + id);
  await expect(page).toHaveURL("/exercises?exercise=" + id);
  await expect(page.getByRole("heading", { name: "Reverse fly" })).toBeVisible();
});
