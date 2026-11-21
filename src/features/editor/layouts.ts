export type LayoutId = "single" | "strip" | "strip3" | "grid" | "duo" | "three" | "film" | "chaos";
export type Slot = { x: number; y: number; width: number; height: number };
export type Layout = { id: LayoutId; name: string; description: string; width: number; height: number; slots: Slot[] };

const slot = (x: number, y: number, width: number, height: number): Slot => ({ x, y, width, height });
export const layouts: Layout[] = [
  { id: "single", name: "Solo", description: "1 foto · persegi", width: 768, height: 826, slots: [slot(24, 24, 720, 720)] },
  { id: "strip", name: "Classic strip", description: "4 foto · landscape", width: 768, height: 2194, slots: [0, 1, 2, 3].map(i => slot(24, 24 + i * 526, 720, 510)) },
  { id: "strip3", name: "Strip 3 Foto", description: "3 foto · strip vertikal", width: 768, height: 1668, slots: [0, 1, 2].map(i => slot(24, 24 + i * 526, 720, 510)) },
  { id: "grid", name: "Kisi 2 × 2", description: "4 foto · persegi", width: 768, height: 826, slots: [0, 1, 2, 3].map(i => slot(24 + i % 2 * 368, 24 + Math.floor(i / 2) * 368, 352, 352)) },
  { id: "duo", name: "Duo portrait", description: "2 foto · portrait", width: 768, height: 586, slots: [slot(24, 24, 352, 480), slot(392, 24, 352, 480)] },
  { id: "three", name: "Triptych", description: "3 foto · editorial", width: 768, height: 972, slots: [slot(24, 24, 720, 370), slot(24, 410, 352, 480), slot(392, 410, 352, 480)] },
  { id: "film", name: "Film contact", description: "4 foto · panorama", width: 768, height: 1714, slots: [0, 1, 2, 3].map(i => slot(24, 24 + i * 406, 720, 390)) },
  { id: "chaos", name: "Chaos grid", description: "4 foto · asimetris", width: 768, height: 1072, slots: [slot(24, 24, 280, 540), slot(320, 24, 424, 260), slot(320, 300, 424, 264), slot(24, 580, 720, 410)] },
];

// Geometry is shared by export, thumbnails and the active camera crop guide.
export function getLayout(id: LayoutId): Layout { return layouts.find(item => item.id === id) ?? layouts[1]; }
export function cropRect(sourceWidth: number, sourceHeight: number, ratio: number): Slot {
  const width = Math.min(sourceWidth, sourceHeight * ratio);
  const height = width / ratio;
  return slot((sourceWidth - width) / 2, (sourceHeight - height) / 2, width, height);
}
