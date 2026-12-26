import type { ExportOptions } from "../editor/canvas";
import { allLayouts } from "../editor/layouts";

export const DRAFT_TTL = 24 * 60 * 60 * 1000;
export type Shot = { photo: string; clip: Blob | null };
export type Draft = { shots: (Shot | null)[]; options: ExportOptions; expiresAt: number };

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open("luma-booth", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("drafts");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function transaction<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
  const db = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = db.transaction("drafts", mode);
    const request = action(tx.objectStore("drafts"));
    tx.oncomplete = () => { db.close(); resolve(request.result); };
    tx.onerror = tx.onabort = () => { db.close(); reject(tx.error ?? new Error("Penyimpanan lokal tidak tersedia.")); };
  });
}

export function validDraft(value: unknown, now = Date.now()): value is Draft {
  if (!value || typeof value !== "object") return false;
  const draft = value as Draft;
  return Number.isFinite(draft.expiresAt) && draft.expiresAt > now && draft.expiresAt <= now + DRAFT_TTL
    && Array.isArray(draft.shots) && draft.shots.length <= 4
    && draft.shots.every(shot => shot === null || (typeof shot.photo === "string" && shot.photo.startsWith("data:image/") && (shot.clip === null || shot.clip instanceof Blob)))
    && !!draft.options && allLayouts.some(layout => layout.id === draft.options.layout)
    && (draft.options.frameTitle === undefined || typeof draft.options.frameTitle === "string")
    && (draft.options.showFrameTitle === undefined || typeof draft.options.showFrameTitle === "boolean")
    && Number.isFinite(draft.options.brightness) && draft.options.brightness >= 60 && draft.options.brightness <= 140;
}

export async function readDraft(): Promise<Draft | null> {
  const value: unknown = await transaction("readonly", store => store.get("latest"));
  if (validDraft(value)) return value;
  if (value) await clearDraft();
  const legacy = localStorage.getItem("luma-booth-draft-v1");
  if (legacy) {
    try {
      const old = JSON.parse(legacy);
      const draft = {
        expiresAt: old.expiresAt,
        options: { layout: "strip", filter: "original", frame: "clean", sticker: "none", brightness: 100 },
        shots: Array.isArray(old.photos) ? old.photos.slice(0, 4).map((photo: string) => photo ? { photo, clip: null } : null) : [],
      };
      if (validDraft(draft)) { await writeDraft(draft); localStorage.removeItem("luma-booth-draft-v1"); return draft; }
      localStorage.removeItem("luma-booth-draft-v1");
    } catch { /* Preserve the legacy session when migration fails. */ }
  }
  return null;
}
export const writeDraft = (draft: Draft) => transaction("readwrite", store => store.put(draft, "latest"));
export const clearDraft = () => transaction("readwrite", store => store.delete("latest"));
