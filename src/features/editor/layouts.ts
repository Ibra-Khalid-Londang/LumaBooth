export type LayoutId = "single" | "strip" | "strip3" | "grid" | "duo" | "three" | "film" | "chaos"
  | "newsprint" | "comic" | "camera" | "twin" | "coast" | "leopard" | "clippings" | "disco";
export type Slot = { x: number; y: number; width: number; height: number; angle?: number };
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
export type Collage = Layout & { asset: string };
const paperSlot = slot(108, 114, 500, 524);
const cameraSlot = slot(96, 174, 306, 228);
export const collages: Collage[] = [
  { id: "coast", name: "Pesisir", description: "2 foto · polaroid miring", asset: "coast", width: 736, height: 1308,
    slots: [{ ...slot(340, 176, 328, 336), angle: 7 }, { ...slot(91, 652, 330, 338), angle: -12 }] },
  { id: "twin", name: "Kamera Kembar", description: "2 foto · berdampingan", asset: "camera", width: 1472, height: 516,
    slots: [cameraSlot, { ...cameraSlot, x: cameraSlot.x + 736 }] },
  { id: "clippings", name: "Kliping", description: "3 foto · kolase mendatar", asset: "paper", width: 1872, height: 922,
    slots: [{ ...slot(85, 145, 500, 524), angle: -7 }, { ...slot(686, 230, 500, 524), angle: 4 }, { ...slot(1287, 121, 500, 524), angle: -5 }] },
  { id: "disco", name: "Disco Berry", description: "4 foto · pemutar musik", asset: "disco", width: 736, height: 1308,
    slots: [slot(52, 546, 232, 232), slot(390, 341, 262, 264), slot(393, 624, 264, 264), slot(396, 908, 265, 264)] },
  { id: "newsprint", name: "Koran Pagi", description: "1 foto · kliping koran", asset: "paper", width: 736, height: 770, slots: [paperSlot] },
  { id: "camera", name: "Kamera Saku", description: "1 foto · layar kamera", asset: "camera", width: 736, height: 516, slots: [cameraSlot] },
  { id: "comic", name: "Panel Komik", description: "1 foto · komik retro", asset: "comic", width: 736, height: 1308, slots: [slot(100, 276, 536, 548)] },
  { id: "leopard", name: "Leopard", description: "2 foto · motif tutul", asset: "leopard", width: 736, height: 1272,
    slots: [slot(47, 210, 488, 342), slot(46, 579, 488, 362)] },
];
export const allLayouts: Layout[] = [...layouts, ...collages];
export function getLayout(id: LayoutId): Layout { return allLayouts.find(item => item.id === id) ?? layouts[1]; }
export function cropRect(sourceWidth: number, sourceHeight: number, ratio: number): Slot {
  const width = Math.min(sourceWidth, sourceHeight * ratio);
  const height = width / ratio;
  return slot((sourceWidth - width) / 2, (sourceHeight - height) / 2, width, height);
}
