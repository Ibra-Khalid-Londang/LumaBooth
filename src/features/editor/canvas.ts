import { getLayout, cropRect, type LayoutId } from "./layouts";
import { filterPixels } from "./pixel-filters";
export type { LayoutId } from "./layouts";
export type FilterId = "original" | "soft" | "mono" | "rose" | "cool" | "warm" | "fade" | "golden" | "matte" | "vivid" | "slate" | "noir" | "peach" | "mint";
export type FrameId = "clean" | "cream" | "neon" | "film";
export type StickerId = "none" | "sparkles" | "hearts" | "stars";

export type ExportOptions = {
  filter: FilterId;
  frame: FrameId;
  sticker: StickerId;
  layout: LayoutId;
  brightness: number;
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

function drawCover(context: CanvasRenderingContext2D, image: HTMLImageElement, x: number, y: number, width: number, height: number) {
  const crop = cropRect(image.width, image.height, width / height);
  context.drawImage(image, crop.x, crop.y, crop.width, crop.height, x, y, width, height);
}

export function imageFilter(options: ExportOptions) {
  return [filterOptions.find(item => item.id === options.filter)?.css, `brightness(${options.brightness / 100})`].filter(value => value && value !== "none").join(" ");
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

export async function composePhotoboothExport(photos: string[], options: ExportOptions): Promise<string> {
  const layout = getLayout(options.layout);
  const images = await Promise.all(layout.slots.map((_, index) => photos[index] ? loadImage(photos[index]) : null));
  const canvas = document.createElement("canvas");
  canvas.width = layout.width;
  canvas.height = layout.height;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas tidak tersedia untuk membuat hasil foto.");
  const nativeFilters = typeof Reflect.get(context, "filter") === "string";
  const colors = frameColors(options.frame);
  context.fillStyle = colors.background;
  context.fillRect(0, 0, canvas.width, canvas.height);
  const sticker = stickerGlyph(options.sticker);
  layout.slots.forEach(({ x, y, width, height }, index) => {
    const image = images[index];
    context.save();
    if (image) {
      if (nativeFilters) context.filter = imageFilter(options);
      drawCover(context, image, x, y, width, height);
      if (!nativeFilters) {
        const imageData = context.getImageData(x, y, width, height);
        filterPixels(imageData.data, imageFilter(options));
        context.putImageData(imageData, x, y);
      }
    } else {
      context.fillStyle = colors.border;
      context.fillRect(x, y, width, height);
      context.fillStyle = colors.ink;
      context.font = "32px Arial, sans-serif";
      context.textAlign = "center";
      context.fillText(String(index + 1), x + width / 2, y + height / 2);
    }
    context.restore();
    if (options.frame !== "clean") {
      context.strokeStyle = colors.border;
      context.lineWidth = 3;
      context.strokeRect(x + 1.5, y + 1.5, width - 3, height - 3);
    }
    if (options.frame === "film") {
      context.fillStyle = colors.background;
      for (let i = 0; i < 6; i++) {
        context.fillRect(x + 6, y + 12 + i * (height - 24) / 6, 6, 12);
        context.fillRect(x + width - 12, y + 12 + i * (height - 24) / 6, 6, 12);
      }
    }
    if (sticker && image) {
      context.fillStyle = colors.ink;
      context.font = `${Math.round(Math.min(width, height) * .14)}px Arial, sans-serif`;
      context.textAlign = "right";
      context.fillText(sticker, x + width - 16, y + 48);
    }
  });
  context.fillStyle = colors.ink;
  context.font = "600 17px Arial, sans-serif";
  context.textAlign = "center";
  context.fillText("LUMA BOOTH", canvas.width / 2, canvas.height - 24);
  return canvas.toDataURL("image/jpeg", 0.92);
}
