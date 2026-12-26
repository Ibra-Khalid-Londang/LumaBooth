import { test, expect, type Page } from "@playwright/test";
import { collages, layouts } from "../src/features/editor/layouts";
import { readFile } from "node:fs/promises";
import { findVintage, framedLayout } from "../src/features/editor/vintage-frames";
import { frameOptions } from "../src/features/editor/canvas";

test("collages switch slot counts, preserve photos and export the selected artwork", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStudio(page);
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Bingkai", exact: true }).click();
  await page.getByRole("button", { name: "Kolase", exact: true }).click();
  await page.getByRole("button", { name: /^Disco Berry/ }).click();
  await page.getByRole("button", { name: "Mulai foto" }).click();
  const download = page.getByRole("button", { name: "Unduh JPG" });
  await expect(download).toBeEnabled();
  for (const item of collages) {
    await page.getByRole("button", { name: `${item.name} ${item.description}`, exact: true }).click();
    await expect(page.locator(".shot-media img")).toHaveCount(item.slots.length);
    await expect(download).toBeEnabled();
    const print = page.locator(".result-stage img");
    await expect(print).toHaveJSProperty("naturalWidth", item.width);
    await expect(print).toHaveJSProperty("naturalHeight", item.height);
    const colors = await print.evaluate((el, slots) => {
      const img = el as HTMLImageElement;
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(img, 0, 0);
      return slots.every(s => {
        const left = ctx.getImageData(s.x + .2 * s.width, s.y + .5 * s.height, 1, 1).data;
        const right = ctx.getImageData(s.x + .8 * s.width, s.y + .5 * s.height, 1, 1).data;
        return left[0] > left[2] && right[2] > right[0];
      });
    }, item.slots);
    expect(colors, item.name).toBe(true);
    await print.screenshot({ path: `test-results/collages/${item.id}.png` });
  }
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.reload();
  await expect(page.locator(".studio-heading")).toContainText("Leopard");
  await page.getByRole("button", { name: "Bingkai", exact: true }).click();
  await page.getByRole("button", { name: "Klasik & vintage" }).click();
  await page.getByRole("button", { name: /^Clean/ }).click();
  await expect(page.locator(".studio-heading")).toContainText("Duo portrait");
});

test("frame picker uses current slot geometry for all frames", async ({ page }) => {
  await openStudio(page);
  for (const layout of layouts) {
    await page.getByRole("button", { name: "Layout", exact: true }).click();
    await page.locator(".layout-options button").filter({ hasText: layout.name }).click();
    await page.getByRole("button", { name: "Bingkai", exact: true }).click();
    const samples = page.locator(".frame-sample");
    await expect(samples).toHaveCount(frameOptions.length);
    for (const [i, frame] of frameOptions.entries()) {
      const sheet = framedLayout(layout, findVintage(frame.id));
      const sample = samples.nth(i);
      await expect.poll(() => sample.evaluate((el, sheet) => {
        const canvas = el as HTMLCanvasElement;
        const ctx = canvas.getContext("2d")!;
        return sheet.slots.every(s => {
          const x = Math.floor((s.x + s.width / 2) * canvas.width / sheet.width);
          const y = Math.floor((s.y + s.height / 2) * canvas.height / sheet.height);
          return Array.from(ctx.getImageData(x, y, 1, 1).data).join(",") === "117,107,98,255";
        });
      }, sheet)).toBe(true);
    }
  }
});

test("three-photo strip preserves outer shots, caption and identical download and share", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await openStudio(page);
  await page.getByRole("button", { name: /^Strip 3 Foto/ }).click();
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto" }).click();
  const download = page.getByRole("button", { name: "Unduh JPG" });
  await expect(download).toBeEnabled();
  const photos = () => page.locator(".shot-media img").evaluateAll(items => items.map(el => (el as HTMLImageElement).src));
  const before = await photos();
  await page.getByRole("button", { name: "Ulangi frame 2", exact: true }).click();
  await expect.poll(async () => (await photos())[1] !== before[1]).toBe(true);
  const after = await photos();
  expect(after).toHaveLength(3);
  expect([after[0], after[2]]).toEqual([before[0], before[2]]);
  await page.getByRole("button", { name: "Bingkai", exact: true }).click();
  await page.getByRole("button", { name: /^Tiket Teater/ }).click();
  const title = 'Rani & Dika <21> "November"';
  await page.getByLabel("Judul bingkai").fill(title);
  await expect(download).toBeEnabled();
  const result = page.locator(".result-stage img");
  const jpg = (await result.getAttribute("src"))!;
  const strip = framedLayout(layouts.find(item => item.id === "strip3")!, findVintage("theatre"));
  const matchesCrop = await result.evaluate((el, slots) => {
    const print = el as HTMLImageElement;
    const canvas = document.createElement("canvas");
    canvas.width = print.naturalWidth;
    canvas.height = print.naturalHeight;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(print, 0, 0);
    return slots.every(s => {
      const left = ctx.getImageData(s.x + s.width * .2, s.y + s.height * .2, 1, 1).data;
      const right = ctx.getImageData(s.x + s.width * .8, s.y + s.height * .2, 1, 1).data;
      return left[0] > left[2] + 100 && right[2] > right[0] + 100;
    });
  }, strip.slots);
  expect(matchesCrop).toBe(true);
  await page.getByLabel("Tampilkan judul").uncheck();
  await expect(download).toBeEnabled();
  expect(await result.getAttribute("src") === jpg).toBe(false);
  await page.reload();
  await page.getByRole("button", { name: "Bingkai", exact: true }).click();
  await expect(page.getByLabel("Judul bingkai")).toHaveValue(title);
  await expect(page.getByLabel("Tampilkan judul")).not.toBeChecked();
  await page.getByLabel("Tampilkan judul").check();
  await expect(download).toBeEnabled();
  expect(await result.getAttribute("src") === jpg).toBe(true);
  const event = page.waitForEvent("download");
  await download.click();
  const file = await event;
  expect(file.suggestedFilename()).toBe("luma-strip3.jpg");
  expect((await readFile((await file.path())!)).toString("base64") === jpg.split(",")[1]).toBe(true);
  await page.evaluate(() => {
    Object.defineProperty(navigator, "canShare", { configurable: true, value: () => true });
    Object.defineProperty(navigator, "share", { configurable: true, value: async ({ files }: ShareData) => {
      const reader = new FileReader();
      reader.onload = () => { document.body.dataset.shared = String(reader.result); };
      reader.readAsDataURL(files![0]);
    } });
  });
  await page.getByRole("button", { name: "Bagikan", exact: true }).click();
  await expect.poll(() => page.evaluate(jpg => document.body.dataset.shared === jpg, jpg)).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

async function fakeCamera(page: Page) {
  await page.addInitScript(() => {
    Object.defineProperty(navigator.mediaDevices, "getUserMedia", { configurable: true, value: async () => {
      const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720;
      const ctx = canvas.getContext("2d")!;
      let frame = 0;
      const paint = () => {
        ctx.fillStyle = "#d02020"; ctx.fillRect(0, 0, 640, 720);
        ctx.fillStyle = "#2050d0"; ctx.fillRect(640, 0, 640, 720);
        ctx.fillStyle = "white"; ctx.font = "80px Arial"; ctx.textAlign = "center";
        ctx.fillText("LUMA →", 640, 300); ctx.font = "35px Arial"; ctx.fillText(`Frame ${frame++}`, 640, 420);
      };
      paint(); setInterval(paint, 50);
      return canvas.captureStream(20);
    } });
  });
}
async function openStudio(page: Page) {
  await fakeCamera(page); await page.goto("/");
  await expect(page.getByRole("button", { name: "Aktifkan kamera", exact: true })).toBeEnabled();
}
async function clearSession(page: Page) {
  await page.getByRole("button", { name: "Hapus sesi", exact: true }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Hapus sesi", exact: true }).click();
}

test("layout count, thumbnail and guide match export geometry for every preset", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Aktifkan kamera", exact: true }).click();
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  for (const layout of layouts) {
    await page.getByRole("button", { name: new RegExp(`^${layout.name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`) }).click();
    await expect(page.locator(".shot-card")).toHaveCount(layout.slots.length);
    expect(await page.locator(".layout-options .selected svg rect").count()).toBe(layout.slots.length + 1);
    const guide = await page.locator(".crop-guide").boundingBox();
    expect(guide!.width / guide!.height).toBeCloseTo(layout.slots[0].width / layout.slots[0].height, 1);
    await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
    await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
    const viewSwitch = page.getByRole("switch", { name: "Lihat kamera" });
    await expect(viewSwitch).not.toBeChecked();
    await viewSwitch.click();
    await expect(viewSwitch).toBeChecked();
    await expect(page.locator(".result-stage")).toHaveCount(0);
    await viewSwitch.press("Space");
    await expect(page.locator(".result-stage img")).toBeVisible();
    await expect(page.getByRole("link", { name: "Masuk untuk menyimpan memori" })).toBeVisible();
    await expect(page.locator(".shot-media img")).toHaveCount(layout.slots.length);
    const print = page.locator(".print-preview img");
    await expect(print).toHaveJSProperty("naturalWidth", layout.width);
    await expect(print).toHaveJSProperty("naturalHeight", layout.height);
    await clearSession(page);
  }
});

test("capture can pause during recording; hover, delete, retake and persistent clips work", async ({ page }) => {
  const errors: string[] = []; page.on("pageerror", error => errors.push(error.message));
  await openStudio(page);
  await page.getByRole("button", { name: /^Duo portrait/ }).click();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.getByText("Live Photo · tahan pose", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Jeda", exact: true }).click();
  await page.waitForTimeout(1600);
  await expect(page.locator(".shot-media img")).toHaveCount(0);
  await page.getByRole("button", { name: "Lanjutkan", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  await expect(page.locator(".shot-media video")).toHaveCount(2);
  const firstBefore = await page.locator(".shot-media img").first().getAttribute("src");
  await page.getByRole("button", { name: "Putar Live Photo frame 1", exact: true }).hover();
  await expect(page.locator(".shot-media video").first()).toHaveJSProperty("paused", false);
  expect(await page.locator(".shot-media video").first().evaluate(el => getComputedStyle(el).transform)).toBe("none");
  await page.getByRole("heading", { name: "Foto dalam sesi ini" }).hover();
  await expect(page.locator(".shot-media video").first()).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Hapus frame 2", exact: true }).click();
  await expect(page.locator(".shot-media img")).toHaveCount(1);
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeDisabled();
  await page.getByRole("button", { name: "Ambil frame 2", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  expect(await page.locator(".shot-media img").first().getAttribute("src")).toBe(firstBefore);
  await expect(page.getByText("Tersimpan di perangkat ini", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.locator(".shot-media video")).toHaveCount(2);
  await expect(page.locator(".layout-options .selected")).toContainText("Duo portrait");
  const expiry = await page.locator(".studio-footer p").textContent();
  await page.reload(); await expect(page.locator(".shot-media video")).toHaveCount(2);
  expect(await page.locator(".studio-footer p").textContent()).toBe(expiry);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh JPG", exact: true }).click();
  expect((await download).suggestedFilename()).toBe("luma-duo.jpg");
  await page.screenshot({ path: "test-results/studio-captured.png", fullPage: true });
  expect(errors).toEqual([]);
});

test("capture and clip have the same non-mirrored orientation", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Solo/ }).click();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Putar Live Photo frame 1", exact: true }).hover();
  await expect(page.locator(".shot-media video")).toHaveJSProperty("paused", false);
  const colors = await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 1280; canvas.height = 720;
    const ctx = canvas.getContext("2d")!;
    return [document.querySelector(".camera-video"), document.querySelector(".shot-media img"), document.querySelector(".shot-media video")].map(el => {
      ctx.drawImage(el as CanvasImageSource, 0, 0, 1280, 720);
      return [Array.from(ctx.getImageData(400, 100, 1, 1).data), Array.from(ctx.getImageData(880, 100, 1, 1).data)];
    });
  });
  for (const [left, right] of colors) { expect(left[0]).toBeGreaterThan(left[2] + 100); expect(right[2]).toBeGreaterThan(right[0] + 100); }
  await page.screenshot({ path: "test-results/studio-camera.png", fullPage: true });
});

test("countdown pauses, stop preserves completed frames, all timer choices respond", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  for (const seconds of [5, 10, 3]) {
    await page.getByRole("button", { name: `${seconds} dtk`, exact: true }).click();
    await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
    await expect(page.locator(".capture-overlay strong")).toHaveText(String(seconds));
    await page.getByRole("button", { name: "Jeda", exact: true }).click();
    await page.waitForTimeout(400);
    await expect(page.locator(".shot-media img")).toHaveCount(0);
    await page.getByRole("button", { name: "Berhenti", exact: true }).click();
    await expect(page.getByRole("button", { name: "Mulai foto", exact: true })).toBeEnabled();
  }
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.locator(".shot-media img")).toHaveCount(1);
  await page.getByRole("button", { name: "Berhenti", exact: true }).click();
  await expect(page.getByRole("button", { name: "Isi 3 frame kosong", exact: true })).toBeEnabled();
});

test("all editor choices update the print and empty/error states are usable", async ({ page }) => {
  await openStudio(page);
  for (const [tab, selector] of [["Filter", ".filter-options button"], ["Bingkai", ".choice-options button"], ["Stiker", ".choice-options button"]]) {
    await page.getByRole("button", { name: tab, exact: true }).click();
    for (const button of await page.locator(selector).all()) { await button.click(); await expect(button).toHaveAttribute("aria-pressed", "true"); }
  }
  await page.getByRole("button", { name: "Cahaya", exact: true }).click();
  await page.getByLabel("Kecerahan").fill("125");
  await expect(page.locator("output")).toHaveText("125%");
  await page.getByRole("button", { name: "Reset cahaya", exact: true }).click();
  await expect(page.locator("output")).toHaveText("100%");
  await page.evaluate(() => { Object.defineProperty(navigator.mediaDevices, "getUserMedia", { value: async () => { throw new DOMException("denied", "NotAllowedError"); } }); });
  await page.getByRole("button", { name: "Aktifkan kamera", exact: true }).click();
  await expect(page.locator(".message[role=alert]")).toContainText("Izin kamera belum diberikan");
  await page.getByRole("button", { name: "Tutup pesan error" }).click();
  await expect(page.locator(".message[role=alert]")).toHaveCount(0);
});

test("desktop, tablet and phone have no document overflow", async ({ page }) => {
  await openStudio(page);
  for (const width of [1440, 1024, 768, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await expect(page.getByRole("button", { name: "Aktifkan kamera", exact: true })).toBeInViewport();
    await page.screenshot({ path: `test-results/studio-${width}.png`, fullPage: true });
  }
  await page.getByRole("link", { name: "Akun saya" }).click();
  await expect(page).toHaveURL(/\/login/);
  await expect(page.getByLabel("Email", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
});

test("touch preview toggles, keyboard focus is visible and reset can be canceled", async ({ browser }) => {
  const context = await browser.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  const page = await context.newPage(); await openStudio(page);
  await page.getByRole("button", { name: /^Solo/ }).tap();
  await page.getByRole("button", { name: "Tanpa", exact: true }).tap();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  await page.getByRole("button", { name: "Putar Live Photo frame 1", exact: true }).tap();
  await expect(page.locator(".shot-media video")).toHaveJSProperty("paused", false);
  await page.getByRole("button", { name: "Jeda Live Photo frame 1", exact: true }).tap();
  await expect(page.locator(".shot-media video")).toHaveJSProperty("paused", true);
  await page.getByRole("button", { name: "Hapus sesi", exact: true }).tap();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.keyboard.press("Escape"); await expect(page.getByRole("dialog")).not.toBeVisible();
  await expect(page.locator(".shot-media img")).toHaveCount(1);
  await page.keyboard.press("Tab");
  expect(await page.evaluate(() => getComputedStyle(document.activeElement!).outlineStyle)).toBe("solid");
  await page.getByRole("button", { name: "Matikan kamera", exact: true }).tap();
  await expect(page.getByRole("button", { name: "Aktifkan kamera", exact: true })).toBeVisible();
  await page.screenshot({ path: "test-results/studio-touch.png", fullPage: true });
  await context.close();
});

test("expired drafts are removed on reopen; legacy photos migrate without renewal", async ({ page }) => {
  await openStudio(page);
  await page.evaluate(() => {
    const canvas = document.createElement("canvas"); canvas.width = 20; canvas.height = 20;
    localStorage.setItem("luma-booth-draft-v1", JSON.stringify({ photos: [canvas.toDataURL()], expiresAt: Date.now() + 60000 }));
  });
  await page.reload(); await expect(page.locator(".shot-media img")).toHaveCount(1);
  expect(await page.evaluate(() => localStorage.getItem("luma-booth-draft-v1"))).toBeNull();
  await page.evaluate(async () => {
    await new Promise<void>((resolve, reject) => {
      const req = indexedDB.open("luma-booth", 1);
      req.onsuccess = () => {
        const db = req.result; const tx = db.transaction("drafts", "readwrite"); const store = tx.objectStore("drafts");
        const read = store.get("latest"); read.onsuccess = () => store.put({ ...read.result, expiresAt: Date.now() - 1 }, "latest");
        tx.oncomplete = () => { db.close(); resolve(); }; tx.onerror = () => reject(tx.error);
      };
    });
  });
  await page.reload(); await expect(page.getByRole("button", { name: "Aktifkan kamera", exact: true })).toBeEnabled();
  await expect(page.locator(".shot-media img")).toHaveCount(0);
});

test("layout changes retain hidden photos and empty slots never reorder survivors", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  const last = await page.locator(".shot-media img").last().getAttribute("src");
  await page.getByRole("button", { name: /^Duo portrait/ }).click();
  await expect(page.locator(".shot-media img")).toHaveCount(2);
  await page.getByRole("button", { name: /^Classic strip/ }).click();
  await expect(page.locator(".shot-media img")).toHaveCount(4);
  expect(await page.locator(".shot-media img").last().getAttribute("src")).toBe(last);
  await page.getByRole("button", { name: "Hapus frame 2", exact: true }).click();
  await expect(page.getByRole("article", { name: "Frame 2", exact: true }).locator("img")).toHaveCount(0);
  expect(await page.getByRole("article", { name: "Frame 4", exact: true }).locator("img").getAttribute("src")).toBe(last);
});

test("unfinished premium cannot charge users", async ({ request }) => {
  const response = await request.post("/api/billing/checkout");
  expect(response.status()).toBe(503);
  expect((await response.json()).error).toContain("Premium belum tersedia");
});

test("video download is separate from playback and sharing offers a file fallback", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Solo/ }).click();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  const clipDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Unduh video frame 1", exact: true }).click();
  expect((await clipDownload).suggestedFilename()).toMatch(/luma-frame-1\.(webm|mp4)/);
  await page.evaluate(() => Object.defineProperty(navigator, "canShare", { configurable: true, value: () => false }));
  const shareDownload = page.waitForEvent("download");
  await page.getByRole("button", { name: "Bagikan", exact: true }).click();
  expect((await shareDownload).suggestedFilename()).toBe("luma-booth.jpg");
  await expect(page.getByRole("status").filter({ hasText: "Browser ini belum mendukung berbagi file" })).toBeVisible();
  const before = await page.locator(".shot-media img").getAttribute("src");
  await page.getByRole("button", { name: "Ulangi frame 1", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG", exact: true })).toBeEnabled();
  expect(await page.locator(".shot-media img").getAttribute("src")).not.toBe(before);
});
test("completed strip can be retaken; cancellation preserves previous shots", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: /^Duo portrait/ }).click();
  await page.getByRole("checkbox", { name: /Live Photo/ }).uncheck();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  const repeat = page.getByRole("button", { name: "Foto ulang semua" });
  await expect(repeat).toBeVisible();
  const originals = await page.locator(".shot-media img").evaluateAll(images => images.map(image => image.getAttribute("src")));
  await page.getByRole("button", { name: "3 dtk" }).click();
  await repeat.click();
  await page.getByRole("button", { name: "Berhenti" }).click();
  await expect(repeat).toBeVisible();
  expect(await page.locator(".shot-media img").evaluateAll(images => images.map(image => image.getAttribute("src")))).toEqual(originals);
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await repeat.click();
  await expect(page.locator(".result-stage")).toBeVisible();
  await expect(page.getByRole("button", { name: "Unduh JPG" })).toBeEnabled();
  const updated = await page.locator(".shot-media img").evaluateAll(images => images.map(image => image.getAttribute("src")));
  expect(updated).toHaveLength(2);
  updated.forEach((photo, i) => expect(photo).not.toBe(originals[i]));
});

test("source correction is baked into still, exported JPG and recorded clip", async ({ page }) => {
  await openStudio(page);
  await page.getByRole("button", { name: "Aktifkan kamera", exact: true }).click();
  await page.getByRole("button", { name: "Koreksi kiri-kanan" }).click();
  await page.getByRole("button", { name: /^Solo/ }).click();
  await page.getByRole("button", { name: "Tanpa", exact: true }).click();
  await page.getByRole("button", { name: "Mulai foto", exact: true }).click();
  await expect(page.getByRole("button", { name: "Unduh JPG" })).toBeEnabled();
  await page.getByRole("button", { name: "Putar Live Photo frame 1" }).hover();
  await expect(page.locator(".is-playing")).toBeVisible();
  for (const selector of [".result-stage img", ".shot-media img", ".shot-media video"]) {
    const pixel = await page.locator(selector).evaluate(element => {
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 100;
      const ctx = canvas.getContext("2d")!;
      ctx.drawImage(element as CanvasImageSource, 0, 0, 100, 100);
      return Array.from(ctx.getImageData(25, 24, 1, 1).data);
    });
    expect(pixel[2]).toBeGreaterThan(pixel[0] + 100);
  }
});
