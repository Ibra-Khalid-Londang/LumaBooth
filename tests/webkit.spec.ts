import { test, expect } from "@playwright/test";
import { layouts } from "../src/features/editor/layouts";

// Windows WebKit has no getUserMedia; test editing restored photos instead of claiming camera coverage.
test("WebKit restores photos, renders every layout, exports filters and fits mobile", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("button", { name: "Aktifkan kamera", exact: true })).toBeEnabled();
  await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red"; context.fillRect(0, 0, 1280, 720);
    localStorage.setItem("luma-booth-draft-v1", JSON.stringify({ photos: Array(4).fill(canvas.toDataURL()), expiresAt: Date.now() + 60000 }));
  });
  await page.reload();
  await expect(page.locator(".shot-media img")).toHaveCount(4);
  for (const layout of layouts) {
    await page.locator(".layout-options button").filter({ hasText: layout.name }).click();
    await expect(page.locator(".shot-card")).toHaveCount(layout.slots.length);
    await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
    await expect(page.locator(".print-preview img")).toHaveJSProperty("naturalHeight", layout.height);
  }
  await page.getByRole("button", { name: "Filter", exact: true }).click();
  await page.getByRole("button", { name: "Mono", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  const color = await page.locator(".print-preview img").evaluate(image => {
    const canvas = document.createElement("canvas"); canvas.width = 768; canvas.height = 1072;
    const ctx = canvas.getContext("2d")!; ctx.drawImage(image as HTMLImageElement, 0, 0);
    return Array.from(ctx.getImageData(100, 100, 1, 1).data);
  });
  expect(Math.abs(color[0] - color[1])).toBeLessThan(5);
  expect(Math.abs(color[1] - color[2])).toBeLessThan(5);
  await page.getByRole("button", { name: "Layout", exact: true }).click();
  await page.getByRole("button", { name: /^Strip 3 Foto/ }).click();
  await page.getByRole("button", { name: "Bingkai", exact: true }).click();
  await page.getByRole("button", { name: /^Lili Malam/ }).click();
  await page.getByLabel("Judul bingkai").fill("Wisuda & Keluarga <2026>");
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  await expect(page.locator(".result-stage img")).toHaveJSProperty("naturalHeight", 1780);
  for (const width of [1440, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await page.screenshot({ path: "test-results/webkit-editor.png", fullPage: true });
});

test("WebKit shows a useful fallback when camera APIs are absent", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Aktifkan kamera", exact: true }).click();
  await expect(page.locator(".message[role=alert]")).toContainText("Kamera memerlukan HTTPS atau localhost");
  await page.getByRole("link", { name: "Akun saya" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
});
