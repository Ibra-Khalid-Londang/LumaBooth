import { createClient } from "@/lib/supabase/client";
import type { LayoutId } from "../editor/layouts";
import type { Shot } from "./draft";

export const MEMORY_BUCKET = "account-memories";
type Memory = {
  version: 1;
  print: string;
  frames: { photo: string; clip: string | null }[];
};

function encodeClip(clip: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result));
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(clip);
  });
}

export async function saveMemory(owner: string, layout: LayoutId, print: string, shots: Shot[]) {
  const frames = await Promise.all(shots.map(async shot => ({
    photo: shot.photo,
    clip: shot.clip ? await encodeClip(shot.clip) : null,
  })));
  const memory: Memory = { version: 1, print, frames };
  const archive = new Blob([JSON.stringify(memory)], { type: "application/json" });
  if (archive.size > 32 * 1024 * 1024) throw new Error("Memori melebihi 32 MB. Unduh hasil ke perangkat ini.");
  const digest = await crypto.subtle.digest("SHA-256", await archive.arrayBuffer());
  const hash = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, "0")).join("");
  const path = owner + "/" + layout + "-" + hash + ".json";
  const { error } = await createClient().storage.from(MEMORY_BUCKET).upload(path, archive, { cacheControl: "0" });
  if (error && error.statusCode !== "409" && !("code" in error && error.code === "ResourceAlreadyExists")) {
    throw new Error("Memori belum tersimpan. Periksa koneksi dan coba lagi.");
  }
}

export async function openMemory(path: string): Promise<Memory> {
  const { data, error } = await createClient().storage.from(MEMORY_BUCKET).download(path);
  if (error) throw error;
  const memory = JSON.parse(await data.text()) as Memory;
  const isPhoto = (value: unknown) => typeof value === "string" && /^data:image\/(jpeg|png|webp);base64,/.test(value);
  if (memory.version !== 1 || !isPhoto(memory.print) || !Array.isArray(memory.frames) ||
      !memory.frames.every(frame => isPhoto(frame?.photo) && (frame.clip === null ||
        (typeof frame.clip === "string" && /^data:video\/(webm|mp4)(;[^,]*)?;base64,/i.test(frame.clip))))) {
    throw new Error("Format memori tidak dikenali.");
  }
  return memory;
}
