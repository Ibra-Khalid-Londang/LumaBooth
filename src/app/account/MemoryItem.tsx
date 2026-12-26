"use client";

import { useState } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MEMORY_BUCKET, openMemory } from "@/features/camera/memory";
import { allLayouts } from "@/features/editor/layouts";

export default function MemoryItem({ path, name, date }: { path: string; name: string; date: string }) {
  const router = useRouter();
  const layout = allLayouts.find(item => name.startsWith(item.id + "-"));
  const [memory, setMemory] = useState<Awaited<ReturnType<typeof openMemory>> | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);

  async function toggleMemory() {
    if (memory) { setMemory(null); return; }
    setBusy(true); setError("");
    try { setMemory(await openMemory(path)); }
    catch { setError("Memori belum bisa dibuka. Coba lagi."); }
    finally { setBusy(false); }
  }

  async function remove() {
    setBusy(true); setError("");
    try {
      const result = await createClient().storage.from(MEMORY_BUCKET).remove([path]);
      if (result.error) throw result.error;
      setDeleted(true);
      router.refresh();
    } catch { setError("Memori belum bisa dihapus. Coba lagi."); }
    finally { setBusy(false); }
  }

  if (deleted) return null;
  return <article className="memory-item">
    <h3>{layout?.name ?? "Foto studio"}</h3><time dateTime={date}>{new Date(date).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Jakarta" })} WIB</time>
    <div className="memory-tools"><button disabled={busy} aria-expanded={Boolean(memory)} onClick={() => void toggleMemory()}>{memory ? "Tutup" : "Buka memori"}</button>
      <button disabled={busy} onClick={() => setConfirmDelete(true)}>Hapus</button></div>
    {confirmDelete && <div><p>Hapus foto dan klip ini dari akunmu?</p><div className="memory-tools">
      <button disabled={busy} onClick={() => setConfirmDelete(false)}>Batal</button>
      <button disabled={busy} onClick={() => void remove()}>Ya, hapus memori</button></div></div>}
    {error && <p role="alert">{error}</p>}
    {memory && <div className="memory-content">
      <Image unoptimized src={memory.print} alt="Lembar foto tersimpan" width={layout?.width ?? 768} height={layout?.height ?? 826} />
      <a href={memory.print} download="luma-booth.jpg">Unduh lembar foto</a>
      {memory.frames.map((frame, i) => <div key={i}>
        {frame.clip && <video controls playsInline preload="none" poster={frame.photo} src={frame.clip} aria-label={`Live Photo frame ${i + 1}`} />}
        <a href={frame.photo} download={`frame-${i + 1}.${frame.photo.slice(11, frame.photo.indexOf(";")).replace("jpeg", "jpg")}`}>Unduh foto {i + 1}</a>
        {frame.clip && <a href={frame.clip} download={`live-${i + 1}.${frame.clip.startsWith("data:video/mp4") ? "mp4" : "webm"}`}>Unduh klip {i + 1}</a>}
      </div>)}
    </div>}
  </article>;
}
