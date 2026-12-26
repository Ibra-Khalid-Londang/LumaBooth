import { test, expect } from "@playwright/test";
import { allLayouts, layouts, cropRect } from "../src/features/editor/layouts";
import { CaptureControl } from "../src/features/camera/capture";
import { validDraft, DRAFT_TTL } from "../src/features/camera/draft";
import { filterPixels } from "../src/features/editor/pixel-filters";
import { filterOptions, imageFilter } from "../src/features/editor/canvas";

test("every layout has visible non-overlapping slots and the correct count", () => {
  const counts = { single: 1, strip: 4, strip3: 3, grid: 4, duo: 2, three: 3, film: 4, chaos: 4,
    coast: 2, twin: 2, clippings: 3, disco: 4, newsprint: 1, camera: 1, comic: 1, leopard: 2 };
  for (const layout of allLayouts) {
    expect(layout.slots).toHaveLength(counts[layout.id]);
    for (const [i, slot] of layout.slots.entries()) {
      expect(slot.x).toBeGreaterThanOrEqual(0); expect(slot.y).toBeGreaterThanOrEqual(0);
      expect(slot.x + slot.width).toBeLessThanOrEqual(layout.width);
      expect(slot.y + slot.height).toBeLessThanOrEqual(layout.height);
      for (const other of layout.slots.slice(i + 1)) {
        expect(slot.x >= other.x + other.width || other.x >= slot.x + slot.width || slot.y >= other.y + other.height || other.y >= slot.y + slot.height).toBe(true);
      }
      for (const [width, height] of [[1280, 720], [720, 1280], [640, 480]]) {
        const crop = cropRect(width, height, slot.width / slot.height);
        expect(crop.width / crop.height).toBeCloseTo(slot.width / slot.height);
        expect(crop.x * 2 + crop.width).toBeCloseTo(width);
        expect(crop.y * 2 + crop.height).toBeCloseTo(height);
      }
    }
  }
  expect(layouts.find(x => x.id === "strip")!.slots[0].width).toBeGreaterThan(layouts.find(x => x.id === "strip")!.slots[0].height);
});

test("pause holds even a zero-second wait, resume releases and cancel aborts", async () => {
  const control = new CaptureControl(); control.pause();
  let finished = false;
  const pending = control.wait(0).then(() => { finished = true; });
  await new Promise(resolve => setTimeout(resolve, 100));
  expect(finished).toBe(false);
  control.resume(); await pending; expect(finished).toBe(true);
  control.pause(); control.cancel();
  await expect(control.wait(0)).rejects.toMatchObject({ name: "AbortError" });
});

test("draft expiry cannot be renewed by reopening and malformed drafts are rejected", () => {
  const now = Date.now();
  const draft = { expiresAt: now + DRAFT_TTL, shots: [{ photo: "data:image/jpeg;base64,a", clip: null }], options: { layout: "strip", brightness: 100 } };
  expect(validDraft(draft, now)).toBe(true);
  expect(validDraft(draft, now + DRAFT_TTL)).toBe(false);
  expect(validDraft({ ...draft, expiresAt: undefined }, now)).toBe(false);
  expect(validDraft({ ...draft, shots: ["bad"] }, now)).toBe(false);
});

test("pixel fallback matches native Canvas for every filter and brightness setting", async ({ page }) => {
  const filters = filterOptions.flatMap(filter => [60, 100, 140].map(brightness => imageFilter({ filter: filter.id, brightness, frame: "clean", sticker: "none", layout: "single" })));
  const samples = await page.evaluate(cssFilters => {
    const source = document.createElement("canvas"); source.width = 1; source.height = 1;
    const src = source.getContext("2d")!; src.fillStyle = "rgb(100,120,140)"; src.fillRect(0, 0, 1, 1);
    const canvas = document.createElement("canvas"); canvas.width = 1; canvas.height = 1;
    const ctx = canvas.getContext("2d")!;
    return cssFilters.map(css => { ctx.clearRect(0, 0, 1, 1); ctx.filter = css; ctx.drawImage(source, 0, 0); return Array.from(ctx.getImageData(0, 0, 1, 1).data); });
  }, filters);
  filters.forEach((css, index) => {
    const pixel = new Uint8ClampedArray([100, 120, 140, 255]); filterPixels(pixel, css);
    for (let channel = 0; channel < 4; channel++) expect(Math.abs(pixel[channel] - samples[index][channel]), css).toBeLessThanOrEqual(3);
  });
});
