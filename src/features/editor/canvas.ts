import { collages, getLayout, cropRect, type Slot, type LayoutId } from "./layouts";
import { collageUrl, drawCollageTitle } from "./collage-art";
import { filterPixels } from "./pixel-filters";
import { artworkUrl, findVintage, framedLayout, vintageFrames, titleLimit, type VintageId, type FrameTitle } from "./vintage-frames";
export type { LayoutId } from "./layouts";
export type FilterId = "original" | "soft" | "mono" | "rose" | "cool" | "warm" | "fade" | "golden" | "matte" | "vivid" | "slate" | "noir" | "peach" | "mint";
export type FrameId = "clean" | "cream" | "neon" | "film" | VintageId;
export type StickerId = "none" | "sparkles" | "hearts" | "stars";

export type Crop = { zoom: number; x: number; y: number };
export type ExportOptions = FrameTitle & {
  filter: FilterId;
  frame: FrameId;
  sticker: StickerId;
  layout: LayoutId;
  brightness: number;
  intensity?: number;
  background?: string;
  caption?: string;
  font?: string;
  stamp?: string;
  stickerPose?: { x: number; y: number; size: number; angle: number };
  crops?: (Crop | undefined)[];
};

export const filterOptions: { id: FilterId; label: string; css: string; tone: string }[] = [
  { id: "original", label: "Original", css: "none", tone: "linear-gradient(145deg,#b7987e,#594c54)" },
  { id: "soft", label: "Soft", css: "saturate(.82) contrast(.94) brightness(1.05)", tone: "linear-gradient(145deg,#e8c6af,#a07d8d)" },
  { id: "mono", label: "Mono", css: "grayscale(1) contrast(1.08)", tone: "linear-gradient(145deg,#c6c3c2,#454349)" },
  { id: "rose", label: "Rose", css: "sepia(.16) hue-rotate(315deg) saturate(1.18)", tone: "linear-gradient(145deg,#e9b1c8,#8e596f)" },
  { id: "cool", label: "Cool", css: "saturate(.86) hue-rotate(12deg) brightness(1.03)", tone: "linear-gradient(145deg,#9bc4d5,#525e85)" },
  { id: "warm", label: "Warm", css: "sepia(.22) saturate(1.12)", tone: "linear-gradient(145deg,#f2c18f,#9a5d4d)" },
  { id: "fade", label: "Soft Fade", css: "contrast(.88) saturate(.72) brightness(1.08)", tone: "linear-gradient(145deg,#d8cbbd,#83899a)" },
  { id: "golden", label: "Golden", css: "sepia(.3) saturate(1.28) brightness(1.03)", tone: "linear-gradient(145deg,#f5d184,#b97845)" },
  { id: "matte", label: "Matte", css: "contrast(.86) saturate(.82) brightness(1.04)", tone: "linear-gradient(145deg,#c0b6a9,#69666e)" },
  { id: "vivid", label: "Vivid", css: "saturate(1.35) contrast(1.06)", tone: "linear-gradient(145deg,#ed7690,#4d8cab)" },
  { id: "slate", label: "Slate", css: "grayscale(.35) hue-rotate(175deg) contrast(1.04)", tone: "linear-gradient(145deg,#a8b8c0,#505c6b)" },
  { id: "noir", label: "Noir", css: "grayscale(1) contrast(1.28) brightness(.94)", tone: "linear-gradient(145deg,#d6d2cf,#28272d)" },
  { id: "peach", label: "Peach", css: "sepia(.12) hue-rotate(330deg) saturate(1.12) brightness(1.05)", tone: "linear-gradient(145deg,#f6c5ae,#c27879)" },
  { id: "mint", label: "Mint", css: "hue-rotate(335deg) saturate(.8) brightness(1.04)", tone: "linear-gradient(145deg,#b2d6c4,#668d8b)" },
];

export const frameOptions: { id: FrameId; label: string; description: string }[] = [
  { id: "clean", label: "Clean", description: "Putih minimal" },
  { id: "cream", label: "Sunday", description: "Krem hangat" },
  { id: "neon", label: "Afterglow", description: "Pink elektrik" },
  { id: "film", label: "Film roll", description: "Analog klasik" },
  ...vintageFrames,
];

export const stickerOptions: { id: StickerId; label: string; glyph: string }[] = [
  { id: "none", label: "Tanpa stiker", glyph: "×" },
  { id: "sparkles", label: "Sparkles", glyph: "✦" },
  { id: "hearts", label: "Hearts", glyph: "♥" },
  { id: "stars", label: "Stars", glyph: "★" },
];

const loadImage = (src: string) => new Promise<HTMLImageElement>((resolve, reject) => {
  const image = new Image();
  image.onload = () => resolve(image);
  image.onerror = () => reject(new Error("Foto tidak dapat diproses."));
  image.src = src;
});

type Source = HTMLImageElement | HTMLVideoElement;
function drawCover(context: CanvasRenderingContext2D, image: Source, x: number, y: number, width: number, height: number, edit?: Crop) {
  const w = image instanceof HTMLVideoElement ? image.videoWidth : image.naturalWidth;
  const h = image instanceof HTMLVideoElement ? image.videoHeight : image.naturalHeight;
  const crop = cropRect(w, h, width / height);
  const sw = crop.width / (edit?.zoom ?? 1);
  const sh = crop.height / (edit?.zoom ?? 1);
  context.drawImage(image, (w - sw) * (edit?.x ?? .5), (h - sh) * (edit?.y ?? .5), sw, sh, x, y, width, height);
}

export function imageFilter(options: ExportOptions) {
  const strength = (options.intensity ?? 100) / 100;
  const css = filterOptions.find(item => item.id === options.filter)?.css.replace(/([a-z-]+)\(([.0-9]+)(deg)?\)/g, (_, name, value, unit) => {
    const base = ["sepia", "grayscale", "hue-rotate"].includes(name) ? 0 : 1;
    return name + "(" + (base + (Number(value) - base) * strength).toFixed(4) + (unit ?? "") + ")";
  });
  return [css, `brightness(${options.brightness / 100})`].filter(value => value && value !== "none").join(" ");
}

function frameColors(frame: FrameId) {
  switch (frame) {
    case "cream": return { background: "#fff4df", ink: "#725a46", border: "#e5d0ae" };
    case "neon": return { background: "#27172b", ink: "#ffc4e5", border: "#d84caa" };
    case "film": return { background: "#171719", ink: "#e9e5dd", border: "#4a4847" };
    default: return { background: "#fffaf5", ink: "#544a50", border: "#e9e1dc" };
  }
}

function stickerGlyph(sticker: StickerId) {
  switch (sticker) {
    case "sparkles": return "✦";
    case "hearts": return "♥";
    case "stars": return "★";
    default: return "";
  }
}

function rotateSlot(context: CanvasRenderingContext2D, slot: Slot) {
  if (!slot.angle) return;
  const cx = slot.x + slot.width / 2;
  const cy = slot.y + slot.height / 2;
  context.translate(cx, cy);
  context.rotate(slot.angle * Math.PI / 180);
  context.translate(-cx, -cy);
}

let lastArt: HTMLImageElement | undefined;
async function artwork(src: string) {
  if (lastArt?.src === src) return lastArt;
  lastArt = await loadImage(src);
  return lastArt;
}

export async function paintSheet(canvas: HTMLCanvasElement, photos: (string | Source)[], options: ExportOptions, thumbnail = false, maxSide = Infinity) {
  const collage = collages.find(item => item.id === options.layout);
  const vintage = collage ? undefined : findVintage(options.frame);
  const layout = framedLayout(getLayout(options.layout), vintage);
  const scale = thumbnail ? Math.min(192 / layout.width, 224 / layout.height) : Math.min(1, maxSide / Math.max(layout.width, layout.height));
  const [backdrop, images] = await Promise.all([
    collage ? artwork(collageUrl(collage, scale)) : vintage ? artwork(artworkUrl(vintage, layout, options, scale)) : null,
    Promise.all(layout.slots.map((_, index) => typeof photos[index] === "string" && photos[index] ? loadImage(photos[index]) : photos[index] || null)),
  ]);
  const sheetWidth = Math.ceil(layout.width * scale);
  const sheetHeight = Math.ceil(layout.height * scale);
  if (canvas.width !== sheetWidth) canvas.width = sheetWidth;
  if (canvas.height !== sheetHeight) canvas.height = sheetHeight;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas tidak tersedia untuk membuat hasil foto.");
  context.setTransform(scale, 0, 0, scale, 0, 0);
  context.textAlign = "start";
  const nativeFilters = typeof Reflect.get(context, "filter") === "string";
  const colors = vintage ? { background: vintage.ground, ink: vintage.ink, border: vintage.paper } : frameColors(options.frame);
  context.fillStyle = options.background || colors.background;
  context.fillRect(0, 0, layout.width, layout.height);
  if (backdrop) context.drawImage(backdrop, 0, 0, layout.width, layout.height);
  if (collage && options.showFrameTitle !== false) {
    drawCollageTitle(context, collage, (options.frameTitle?.trim() || collage.name).slice(0, titleLimit));
  }
  const sticker = stickerGlyph(options.sticker);
  layout.slots.forEach((slot, index) => {
    const { x, y, width, height } = slot;
    const image = images[index];
    if (typeof image === "string") return;
    context.save();
    rotateSlot(context, slot);
    context.save();
    if (image) {
      if (nativeFilters) {
        context.filter = imageFilter(options);
        drawCover(context, image, x, y, width, height, options.crops?.[index]);
      } else {
        const buffer = document.createElement("canvas");
        buffer.width = width;
        buffer.height = height;
        const pixels = buffer.getContext("2d")!;
        drawCover(pixels, image, 0, 0, width, height, options.crops?.[index]);
        const imageData = pixels.getImageData(0, 0, width, height);
        filterPixels(imageData.data, imageFilter(options));
        pixels.putImageData(imageData, 0, 0);
        context.drawImage(buffer, x, y);
      }
    } else if (thumbnail) {
      context.fillStyle = "#756b62";
      context.fillRect(x, y, width, height);
    } else {
      context.fillStyle = colors.border;
      context.fillRect(x, y, width, height);
      context.fillStyle = colors.ink;
      context.font = "32px Arial, sans-serif";
      context.textAlign = "center";
      context.fillText(String(index + 1), x + width / 2, y + height / 2);
    }
    context.restore();
    if (!collage && !vintage && options.frame !== "clean") {
      context.strokeStyle = colors.border;
      context.lineWidth = 3;
      context.strokeRect(x + 1.5, y + 1.5, width - 3, height - 3);
    }
    if (!collage && options.frame === "film") {
      context.fillStyle = colors.background;
      for (let i = 0; i < 6; i++) {
        context.fillRect(x + 6, y + 12 + i * (height - 24) / 6, 6, 12);
        context.fillRect(x + width - 12, y + 12 + i * (height - 24) / 6, 6, 12);
      }
    }
    if (sticker && image) {
      context.save();
      const pose = options.stickerPose ?? { x: .85, y: .15, size: .14, angle: 0 };
      context.translate(x + width * pose.x, y + height * pose.y);
      context.rotate(pose.angle * Math.PI / 180);
      context.font = Math.round(Math.min(width, height) * pose.size) + "px Arial";
      context.textAlign = "center";
      context.textBaseline = "middle";
      context.fillStyle = "#fff";
      context.shadowColor = "#000";
      context.shadowBlur = 5;
      context.fillText(sticker, 0, 0);
      context.restore();
    }
    if (image && options.stamp) {
      context.fillStyle = "#ffc084";
      context.font = "bold " + Math.round(width * .044) + "px monospace";
      context.textAlign = "right";
      context.fillText(options.stamp, x + width - 12, y + height - 12);
    }
    context.restore();
  });
  context.fillStyle = colors.ink;
  context.font = "600 17px Arial, sans-serif";
  context.textAlign = "center";
  if (options.caption?.trim()) {
    context.font = "bold 26px " + (options.font || "Georgia");
    const w = Math.min(layout.width - 12, context.measureText(options.caption).width + 32);
    context.fillStyle = "#171419df";
    context.fillRect((layout.width - w) / 2, layout.height - 46, w, 42);
    context.fillStyle = "white";
    context.fillText(options.caption, layout.width / 2, layout.height - 16, w - 16);
  } else if (!vintage && !collage) context.fillText("LUMA BOOTH", layout.width / 2, layout.height - 24);
}

export function paintFrameSample(canvas: HTMLCanvasElement, layout: LayoutId, frame: FrameId) {
  return paintSheet(canvas, [], { layout, frame, filter: "original", sticker: "none", brightness: 100 }, true);
}

export async function composePhotoboothExport(photos: string[], options: ExportOptions): Promise<string> {
  const canvas = document.createElement("canvas");
  await paintSheet(canvas, photos, options);
  return canvas.toDataURL("image/jpeg", 0.92);
}
