"use client";

import { useEffect, useRef, useState } from "react";
import { newDraftExpiry, exchangeDraft, listDrafts, removeDraft, validDraft } from "./draft";
import { importPhoto, filename, downloadBundle, liveStrip } from "./media";
import Room from "./Room";
import { hasSupabaseConfig } from "../../lib/supabase/config";
import Link from "next/link";
import Image from "next/image";
import { composePhotoboothExport, filterOptions, frameOptions, stickerOptions, imageFilter, paintFrameSample, paintSheet, type ExportOptions } from "../editor/canvas";
import { collages, layouts, getLayout, cropRect, type Layout } from "../editor/layouts";
import { findVintage, framedLayout, titleLimit } from "../editor/vintage-frames";
import { CaptureControl, recordCameraMoment, snapshot, supportsRecording } from "./capture";
import { readDraft, writeDraft, clearDraft, DRAFT_TTL, type Shot, type Draft } from "./draft";
import FramePreview, { downloadFile } from "./FramePreview";
import { saveMemory } from "./memory";

const poses = {
  Pasangan: ["Saling menatap", "Sandarkan kepala", "Bentuk hati berdua"],
  Sahabat: ["Tiru ekspresi teman", "Saling tunjuk", "Punggung bertemu"],
  Solo: ["Lihat ke samping", "Tangan di dagu", "Kedip satu mata"],
  Lucu: ["Pipi menggembung", "Muka terkejut", "Kacamata jari"],
  Wisuda: ["Pegang toga", "Tunjukkan ijazah", "Angkat topi"],
  Keluarga: ["Rapatkan bahu", "Peluk dari belakang", "Lambaikan tangan"],
};
const moods = {
  Romantis: ["coast", "leopard", "duo"],
  Retro: ["newsprint", "camera", "twin", "film"],
  Ceria: ["disco", "comic", "chaos"],
  Monokrom: ["clippings", "strip3", "single"],
} as const;
const initialOptions: ExportOptions = { layout: "strip", filter: "original", frame: "clean", sticker: "none", brightness: 100 };
const tools = ["Layout", "Filter", "Bingkai", "Stiker", "Cahaya"] as const;
type Tool = typeof tools[number];
function FrameSample({ layout, frame }: Pick<ExportOptions, "layout" | "frame">) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    if (canvas) void paintFrameSample(canvas, layout, frame).catch(() => { canvas.hidden = true; });
  }, [layout, frame]);
  return <canvas ref={ref} aria-hidden="true" className="frame-sample" />;
}
function TemplatePreview({ options }: { options: ExportOptions }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const view = canvas.current;
    if (!view) return;
    let canceled = false;
    const sample = document.createElement("canvas");
    const photos = getLayout(options.layout).slots.map(() => "/sample.jpg");
    void paintSheet(sample, photos, options, true).then(() => {
      if (canceled) return;
      view.width = sample.width;
      view.height = sample.height;
      view.getContext("2d")?.drawImage(sample, 0, 0);
    }).catch(() => { if (!canceled) view.width = 0; });
    return () => { canceled = true; };
  }, [options]);
  return <canvas ref={canvas} role="img" aria-label="Contoh tampilan template" />;
}

function LayoutThumbnail({ layout }: { layout: Layout }) {
  return <svg viewBox={`0 0 ${layout.width} ${layout.height}`} aria-hidden="true" className="layout-thumbnail"><rect width={layout.width} height={layout.height} fill="currentColor" rx="14" />{layout.slots.map(({ angle, ...slot }, i) => <rect key={i} {...slot} transform={angle ? `rotate(${angle} ${slot.x + slot.width / 2} ${slot.y + slot.height / 2})` : undefined} fill="var(--bg)" />)}</svg>;
}

export default function Photobooth({ owner }: { owner: string | null }) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const controlRef = useRef<CaptureControl | null>(null);
  const mountedRef = useRef(true);
  const cameraRequest = useRef(0);
  const saveQueue = useRef(Promise.resolve());
  const [hydrated, setHydrated] = useState(false);
  const [shots, setShots] = useState<(Shot | null)[]>([]);
  const [options, setOptions] = useState(initialOptions);
  const [expiresAt, setExpiresAt] = useState(0);
  const [storageMessage, setStorageMessage] = useState("Memuat sesi terakhir…");
  const [ready, setReady] = useState(false);
  const [starting, setStarting] = useState(false);
  const [correctMirror, setCorrectMirror] = useState(false);
  const [showCamera, setShowCamera] = useState(false);
  const [replacement, setReplacement] = useState<(Shot | null)[] | null>(null);
  const [sourceSize, setSourceSize] = useState({ width: 1280, height: 720 });
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [paused, setPaused] = useState(false);
  const [countdown, setCountdown] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [recording, setRecording] = useState(false);
  const [timer, setTimer] = useState(3);
  const [live, setLive] = useState(true);
  const [activeTool, setActiveTool] = useState<Tool>("Layout");
  const [showCollages, setShowCollages] = useState(false);
  const [preview, setPreview] = useState("");
  const [renderedInput, setRenderedInput] = useState<{ shots: (Shot | null)[]; options: ExportOptions } | null>(null);
  const [rendering, setRendering] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState<typeof renderedInput>(null);
  const savingRef = useRef(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const clearDialog = useRef<HTMLDialogElement>(null);
  const [drawer, setDrawer] = useState(false);
  const [full, setFull] = useState(false);
  const enlarge = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (full) enlarge.current?.focus({preventScroll:true});
  }, [full]);
  const pinch = useRef({ distance: 0, zoom: 1 });
  const [zoom, setZoom] = useState(1);
  const [rear, setRear] = useState(false);
  const [flash, setFlash] = useState(false);
  const [sound, setSound] = useState(false);
  const [economy, setEconomy] = useState(false);
  const [pose, setPose] = useState<keyof typeof poses>();
  const [favorites, setFavorites] = useState<ExportOptions[]>([]);
  const [editing, setEditing] = useState<"idle" | "started" | "dragging">("idle");
  useEffect(() => {
    const stop = () => setEditing("idle");
    window.addEventListener("pointerup", stop);
    window.addEventListener("pointercancel", stop);
    window.addEventListener("blur", stop);
    return () => {
      window.removeEventListener("pointerup", stop);
      window.removeEventListener("pointercancel", stop);
      window.removeEventListener("blur", stop);
    };
  }, []);
  const [past, setPast] = useState<Draft[]>([]);
  const [future, setFuture] = useState<Draft[]>([]);
  const [removing, setRemoving] = useState<number>();
  const [archives, setArchives] = useState<Draft[]>([]);
  const [undoMessage, setUndoMessage] = useState("");
  const [working, setWorking] = useState(false);
  const [editIndex, setEditIndex] = useState(0);
  const library = useRef<HTMLDialogElement>(null);
  const picker = useRef<HTMLInputElement>(null);
  const audio = useRef<AudioContext | null>(null);
  const shutter = useRef<HTMLButtonElement>(null);
  const layout = getLayout(options.layout);
  const collage = collages.find(item => item.id === layout.id);
  const standardLayout = collage ? layouts.find(item => item.slots.length === layout.slots.length)! : layout;
  const vintage = findVintage(options.frame);
  const sheet = framedLayout(layout, collage ? undefined : vintage);
  const count = layout.slots.length;
  const visibleShots = replacement ?? shots;
  const filled = layout.slots.filter((_, i) => visibleShots[i]).length;
  const showResult = filled === count && !busy && !showCamera && Boolean(preview);
  const activeSlot = sheet.slots[Math.min(activeIndex, count - 1)];
  const crop = cropRect(sourceSize.width, sourceSize.height, activeSlot.width / activeSlot.height);
  const samplePhoto = visibleShots.find(shot => shot)?.photo;
  const filter = imageFilter(options);
  const resultReady = renderedInput?.shots === shots && renderedInput?.options === options;

  useEffect(() => {
    mountedRef.current = true;
    let canceled = false;
    void listDrafts().catch(() => {});

    void readDraft().then(draft => {
      if (canceled) return;
      try {
        const saved = JSON.parse(localStorage.getItem("luma-favorites") || "[]");
        if (Array.isArray(saved)) {
          setFavorites(saved.filter(item => item && [...layouts, ...collages].some(layout => layout.id === item.layout)
            && frameOptions.some(frame => frame.id === item.frame)));
        }
      } catch { /* Favorites are optional when storage is blocked. */ }
      try { setCorrectMirror(localStorage.getItem("luma-camera-correction") === "true"); } catch { /* Preference is optional. */ }
      if (draft) {
        setShots(draft.shots); setOptions(draft.options); setExpiresAt(draft.expiresAt);
        setNotice("Sesi terakhir dipulihkan. Foto dan Live Photo tetap ada di perangkat ini.");
      }
      setStorageMessage(draft ? "Sesi terakhir dipulihkan" : "Foto tersimpan otomatis di perangkat ini");
    }).catch(() => { if (!canceled) setStorageMessage("Penyimpanan browser tidak tersedia. Unduh hasil sebelum menutup halaman."); })
      .finally(() => { if (!canceled) setHydrated(true); });
    return () => {
      canceled = true; mountedRef.current = false;
      void audio.current?.close(); audio.current = null;
      controlRef.current?.cancel(); streamRef.current?.getTracks().forEach(track => track.stop());
    };
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    const draft: Draft = { shots, options, expiresAt };
    // Serialize writes so a slow previous save cannot resurrect a cleared session.
    saveQueue.current = saveQueue.current.catch(() => {}).then(async () => {
      if (shots.some(Boolean) && expiresAt > Date.now()) await writeDraft(draft);
      else await clearDraft();
    }).then(() => {
      if (mountedRef.current) setStorageMessage(shots.some(Boolean) ? "Tersimpan di perangkat ini" : "Foto tersimpan otomatis di perangkat ini");
    }).catch(() => {
      if (mountedRef.current) setStorageMessage("Penyimpanan penuh atau diblokir. Unduh hasil sebelum menutup halaman.");
    });
  }, [shots, options, expiresAt, hydrated]);

  useEffect(() => {
    if (!expiresAt) return;
    const expire = () => {
      if (Date.now() < expiresAt) return;
      controlRef.current?.cancel(); setPast([]); setFuture([]); setShots([]); setExpiresAt(0);
      setNotice("Sesi sebelumnya sudah melewati 24 jam dan dihapus dari browser ini.");
    };
    const timeout = setTimeout(expire, Math.max(0, expiresAt - Date.now()));
    window.addEventListener("focus", expire);
    return () => { clearTimeout(timeout); window.removeEventListener("focus", expire); };
  }, [expiresAt]);

  useEffect(() => {
    let canceled = false;
    const id = setTimeout(() => {
      setRendering(true);
      void composePhotoboothExport(shots.map(shot => shot?.photo ?? ""), options).then(url => {
        if (!canceled) { setPreview(url); setRenderedInput({ shots, options }); setRendering(false); }
      }).catch(() => { if (!canceled) { setRendering(false); setPreview(""); setError("Hasil belum dapat disusun. Coba ganti bingkai."); } });
    }, 60);
    return () => { canceled = true; clearTimeout(id); };
  }, [shots, options]);

  useEffect(() => {
    if (confirmClear) clearDialog.current?.showModal();
    else clearDialog.current?.close();
  }, [confirmClear]);
  useEffect(() => {
    const handleVisibility = () => {
      if (document.hidden && controlRef.current) { controlRef.current.pause(); setPaused(true); }
    };
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  const current = { shots, options, expiresAt };
  function checkpoint() {
    setUndoMessage("");
    setPast(previous => [...previous.slice(-11), current]);
    setFuture([]);
  }
  function restore(draft: Draft) {
    setUndoMessage("");
    setOptions(draft.options);
    setShots(draft.shots);
    setExpiresAt(draft.expiresAt);
    setActiveIndex(0);
    setEditIndex(0);
    setShowCamera(false);
    setShowCollages(collages.some(item => item.id === draft.options.layout));
    setNotice("");
  }
  function undo(redo = false) {
    const stack = redo ? future : past;
    const target = stack.at(-1);
    if (!target) return;
    (redo ? setFuture : setPast)(stack.slice(0, -1));
    (redo ? setPast : setFuture)(previous => [...previous, current]);
    if (!target.expiresAt || validDraft(target)) restore(target);
    else setNotice("Sesi sudah kedaluwarsa.");
  }
  function stopCamera() {
    cameraRequest.current++;
    streamRef.current?.getTracks().forEach(track => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    setReady(false);
  }
  useEffect(() => {
    if (showResult && ready && !starting) {
      const id = setTimeout(stopCamera, 0);
      return () => clearTimeout(id);
    }
  }, [showResult, ready, starting]);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if (event.key === "Escape") { setFull(false); setZoom(1); setDrawer(false); }
      if (event.code === "Space" && filled < count && !drawer && !event.repeat && event.target === document.body && !document.querySelector("dialog[open]")) {
        event.preventDefault();
        shutter.current?.click();
      }
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [filled, count, drawer]);
  function beep(hz: number) {
    if (!sound || !audio.current) return;
    const ctx = audio.current;
    const tone = ctx.createOscillator();
    const volume = ctx.createGain();
    tone.frequency.value = hz;
    volume.gain.setValueAtTime(.08, ctx.currentTime);
    volume.gain.exponentialRampToValueAtTime(.001, ctx.currentTime + .09);
    tone.connect(volume).connect(ctx.destination);
    tone.start(); tone.stop(ctx.currentTime + .1);
  }
  const startCamera = async (back = rear) => {
    if (streamRef.current && videoRef.current && videoRef.current.readyState >= 2) return true;
    const request = ++cameraRequest.current;
    setStarting(true); setError("");
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Kamera memerlukan HTTPS atau localhost dan browser yang mendukung akses kamera.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: back ? "environment" : "user" }, width: { ideal: economy ? 640 : 1280 }, height: { ideal: economy ? 360 : 720 } } });
      if (!mountedRef.current || request !== cameraRequest.current) { stream.getTracks().forEach(track => track.stop()); return false; }
      const video = videoRef.current;
      if (!video) throw new Error("Preview kamera tidak tersedia.");
      streamRef.current = stream; video.srcObject = stream;
      await video.play();
      if (!video.videoWidth) throw new Error("Kamera belum mengirim gambar. Coba aktifkan lagi.");
      setSourceSize({ width: video.videoWidth, height: video.videoHeight }); setReady(true);
      stream.getVideoTracks()[0].onended = () => { setReady(false); controlRef.current?.cancel(); setError("Koneksi kamera terputus. Aktifkan kamera kembali."); };
      if (!supportsRecording()) { setLive(false); setNotice("Browser ini mendukung foto, tetapi belum mendukung Live Photo."); }
      return true;
    } catch (cause) {
      stream?.getTracks().forEach(track => track.stop()); streamRef.current = null;
      const message = cause instanceof DOMException && cause.name === "NotAllowedError" ? "Izin kamera belum diberikan. Izinkan kamera lewat pengaturan situs, lalu coba lagi."
        : cause instanceof DOMException && cause.name === "NotFoundError" ? "Kamera tidak ditemukan. Sambungkan kamera lalu coba lagi."
        : cause instanceof Error ? cause.message : "Kamera tidak dapat diaktifkan.";
      if (mountedRef.current) { setError(message); setReady(false); }
      return false;
    } finally { if (mountedRef.current) setStarting(false); }
  };

  const capture = async (onlyIndex?: number, repeatAll = false) => {
    if (controlRef.current || starting || !hydrated) return;
    const control = new CaptureControl(); controlRef.current = control;
    setZoom(1);
    setDrawer(false);
    document.getElementById("studio-view")?.scrollIntoView({block:"nearest"});
    if (sound && window.AudioContext) {
      audio.current ??= new AudioContext();
      void audio.current.resume();
    }
    setBusy(true); setPaused(false); setError(""); setNotice("");
    try {
      if (!await startCamera()) return;
      checkpoint();
      const pending = Array.from({length: Math.max(count, shots.length)}, (_, i) => shots[i] ?? null);
      if (repeatAll) setReplacement(Array(count).fill(null));
      const indices = onlyIndex === undefined ? layout.slots.map((_, i) => i).filter(i => repeatAll || !shots[i]) : [onlyIndex];
      for (const index of indices) {
        setActiveIndex(index);
        let last = 0;
        const tick = (n: number) => {
          if (n && n !== last && timer) beep(660);
          last = n;
          setCountdown(timer ? n || null : null);
        };
        const liveDuration = live && supportsRecording() ? 1400 : 0;
        await control.wait(Math.max(0, timer * 1000 - liveDuration), (_, remaining) => tick(Math.ceil((remaining + liveDuration) / 1000)));
        setCountdown(null);
        let clip: Blob | null = null;
        if (liveDuration && streamRef.current && videoRef.current) {
          setRecording(true);
          clip = await recordCameraMoment(videoRef.current, streamRef.current, correctMirror, control, tick);
          setRecording(false);
        }
        await control.wait(0);
        if (!videoRef.current) throw new Error("Kamera terputus.");
        if (flash) await control.wait(100);
        beep(1050);
        const shot = { photo: snapshot(videoRef.current, correctMirror), clip };
        pending[index] = shot;
        if (!repeatAll) clearCrop(index);
        if (repeatAll) {
          setReplacement(previous => (previous ?? []).map((old, i) => i === index ? shot : old));
        } else {
          setShots([...pending]);
          setExpiresAt(newDraftExpiry());
        }
        await control.wait(180);
      }
      if (repeatAll) {
        setOptions(previous => ({ ...previous, crops: undefined }));
        setShots(pending);
        setExpiresAt(newDraftExpiry());
      }
      setShowCamera(false);
      setNotice(onlyIndex === undefined ? "Selesai. Periksa tiap foto, lalu unduh hasilnya." : `Frame ${onlyIndex + 1} sudah diganti.`);
    } catch (cause) {
      if (!(cause instanceof DOMException && cause.name === "AbortError")) setError(cause instanceof Error ? cause.message : "Foto gagal diambil.");
    } finally {
      controlRef.current = null;
      if (mountedRef.current) { setReplacement(null); setBusy(false); setPaused(false); setCountdown(null); setRecording(false); }
    }
  };

  const changeOptions = (changes: Partial<ExportOptions>) => {
    if (busy || working) return;
    if (editing !== "dragging") checkpoint();
    if (editing === "started") setEditing("dragging");
    setOptions(previous => ({ ...previous, ...changes }));
    if (changes.layout) {
      setActiveIndex(0);
      setNotice("Layout diperbarui. Foto mengikuti urutan slot. Foto lainnya tetap disimpan jika kamu kembali ke layout sebelumnya.");
    }
  };
  useEffect(() => {
    if (!undoMessage) return;
    const timeout = setTimeout(() => setUndoMessage(""), 7000);
    return () => clearTimeout(timeout);
  }, [undoMessage]);
  const deleteShot = (index: number) => {
    checkpoint();
    setUndoMessage("Foto " + (index + 1) + " dihapus.");
    setShots(previous => previous.map((shot, i) => i === index ? null : shot));
    setActiveIndex(index); setNotice(`Frame ${index + 1} kosong. Tekan tombol ulang pada slot untuk mengisinya.`);
  };
  const reset = () => {
    setPast([]); setFuture([]); setShots([]); setExpiresAt(0); setOptions(initialOptions); setShowCamera(false); setActiveIndex(0); setNotice("Sesi baru siap."); setConfirmClear(false);
    localStorage.removeItem("luma-booth-draft-v1");
  };
  const share = async () => {
    try {
      const blob = await (await fetch(preview)).blob();
      const file = new File([blob], "luma-booth.jpg", { type: "image/jpeg" });
      if (navigator.canShare?.({ files: [file] })) await navigator.share({ files: [file], title: "Luma Booth" });
      else { downloadFile(preview, "luma-booth.jpg"); setNotice("Browser ini belum mendukung berbagi file. Foto diunduh untuk dibagikan."); }
    } catch (cause) { if (!(cause instanceof DOMException && cause.name === "AbortError")) setError("Foto belum bisa dibagikan. Gunakan Unduh JPG."); }
  };

  const canExport = !busy && !rendering && resultReady && Boolean(preview) && filled === count;
  const saveToAccount = async () => {
    if (!owner || !canExport || savingRef.current) return;
    savingRef.current = true;
    setSaving(true);
    setError("");
    try {
      const frames = shots.slice(0, count).filter((shot): shot is Shot => Boolean(shot));
      await saveMemory(owner, layout.id, preview, frames);
      setSaved(renderedInput);
      setNotice("Memori tersimpan. Buka Akun saya untuk melihatnya lagi.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Memori belum tersimpan. Coba lagi.");
    } finally {
      savingRef.current = false;
      setSaving(false);
    }
  };
  function clearCrop(index: number) {
    setOptions(previous => ({ ...previous, crops: previous.crops?.map((crop, i) => i === index ? undefined : crop) }));
  }
  function place(index: number, shot: Shot) {
    clearCrop(index);
    setShots(previous => {
      const next = Array.from({length: Math.max(count, previous.length, index + 1)}, (_, i) => previous[i] ?? null);
      next[index] = shot;
      return next;
    });
    setExpiresAt(newDraftExpiry());
    setShowCamera(false);
  }
  async function run(task: () => Promise<void>) {
    setWorking(true);
    try { await task(); }
    catch (cause) { setError(cause instanceof Error ? cause.message : "Gagal memproses foto."); }
    finally { setWorking(false); }
  }
  function swap(a: number, b: number) {
    if (a === b || a < 0 || b < 0 || a >= count || b >= count) return;
    const next = Array.from({length: Math.max(count, shots.length)}, (_, i) => shots[i] ?? null);
    const crops = [...(options.crops ?? [])];
    [next[a], next[b]] = [next[b], next[a]];
    [crops[a], crops[b]] = [crops[b], crops[a]];
    changeOptions({ crops });
    setShots(next);
    setEditIndex(b);
  }
  const selected = Math.min(editIndex, count - 1);
  const cropEdit = options.crops?.[selected] ?? { x: .5, y: .5, zoom: 1 };
  const stickerPose = options.stickerPose ?? { x: .85, y: .15, size: .14, angle: 0 };
  const frames = shots.slice(0, count).filter((item): item is Shot => !!item);
  const favorite = favorites.some(item => item.layout === layout.id && item.frame === options.frame);
  const locked = busy || starting || working || !hydrated;
  function openTools(tool: Tool) {
    setActiveTool(tool);
    setShowCollages(Boolean(collage));
    setDrawer(window.innerWidth <= 850);
    document.querySelector(".sheet-body")?.scrollTo(0,0);
  }
  async function switchDraft(target?: Draft) {
    await saveQueue.current;
    await exchangeDraft(current, target);
    restore(target ?? { shots: [], options: initialOptions, expiresAt: 0 });
    setPast([]); setFuture([]); setDrawer(false);
    library.current?.close();
  }
  const exportActions = <div className="export-actions">
    <button className="primary" disabled={!canExport} onClick={() => downloadFile(preview, filename(layout.id, "jpg"))}>Unduh JPG</button>
    <button disabled={!canExport} onClick={() => void share()}>Bagikan</button>
    <button disabled={!canExport || working} onClick={() => void run(() => downloadBundle(frames, preview))}>Unduh semua · ZIP</button>
    {frames.some(item => item.clip) && <button disabled={!canExport || working} onClick={() => void run(() => liveStrip(frames, options))}>{working ? "Memproses…" : "Unduh Live Strip"}</button>}
    {filled === count && (owner
      ? <button className="memory-action" disabled={!canExport || saving || saved === renderedInput} onClick={() => void saveToAccount()}>{saving ? "Menyimpan…" : saved && saved === renderedInput ? "Tersimpan di akun" : "Simpan ke akun"}</button>
      : <Link className="memory-action" href="/login">Masuk untuk menyimpan memori</Link>)}
  </div>;

  return <div className={showResult ? "booth-shell reviewing" : "booth-shell"}>
    <a className="skip-link" href="#studio">Langsung ke studio</a>
    <header inert={full} className="topbar"><Link className="brand" href="/">luma<span>booth</span><span className="brand-period">.</span></Link><nav>
        <a href="#camera" onClick={() => setDrawer(false)}>Studio</a>
        <button onClick={() => { openTools("Layout"); if (window.innerWidth > 850) document.getElementById("studio-settings")?.scrollIntoView({block:"nearest"}); }}>Template</button>
        <button disabled={locked} onClick={() => void run(async () => { setArchives(await listDrafts()); library.current?.showModal(); })}>Memori</button>
      </nav><Link className="account-link" href="/account">Akun saya</Link></header>
    <main id="studio" className="studio"
      onPointerDownCapture={event => {
        if (locked || !(event.target instanceof Element) || !event.target.closest('input[type="range"], .sticker-pad')) return;
        setEditing("started");
      }}
    >
      <div inert={full} className="studio-heading"><div><h1>{showResult ? "Hasil fotomu" : "Studio kamera"}</h1><p>{layout.name} · {count} frame</p></div>
        {filled === count && preview && !busy && <button type="button" role="switch" aria-label="Lihat kamera" aria-checked={showCamera}
          aria-controls="studio-view" className="view-switch" disabled={starting}
          onClick={async () => { if (showCamera) setShowCamera(false); else if (await startCamera()) setShowCamera(true); }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <rect x="6" y="2" width="12" height="15" rx="6" /><path d="m9 10 4-4m-1 6 3-3M12 17v4m-4 1h8" />
          </svg><span>Kamera</span><span aria-hidden="true" className="switch-track" />
        </button>}
      </div>
      {error && !full && <div className="message error" role="alert">{error}<button aria-label="Tutup pesan error" onClick={() => setError("")}>×</button></div>}
      <div className="workspace">
        <section id="camera" className="camera-column" aria-label="Studio kamera">
          <div className="quick" inert={full}>
            <button disabled={locked || !past.length} onClick={() => undo()}>Urungkan</button>
            <button disabled={locked || !future.length} onClick={() => undo(true)}>Ulangi edit</button>
            <button disabled={locked} onClick={() => picker.current?.click()}>{filled === count ? `Ganti foto ${selected + 1} dari galeri` : "Galeri"}</button>
            <input hidden ref={picker} type="file" accept="image/jpeg,image/png,image/webp" multiple onChange={event => {
              const files = Array.from(event.target.files ?? []);
              event.target.value = "";
              if (!files.length) return;
              const empty = layout.slots.map((_, i) => i).filter(i => !shots[i]);
              const indices = empty.length ? empty : [selected];
              void run(async () => {
                const photos = await Promise.all(files.slice(0, indices.length).map(file => importPhoto(file)));
                checkpoint();
                photos.forEach((shot, i) => place(indices[i], shot));
                setNotice(photos.length + " foto dipasang. " + (photos.length < files.length ? "Slot lain sudah penuh." : ""));
              });
            }} />
            {hasSupabaseConfig() && <Room locked={locked} shots={shots} layout={layout} choose={item => changeOptions({ layout: item.id, frame:"clean" })} insert={place} />}
          </div>
          <div className={full ? "focus-view" : "view-wrap"} role={full ? "dialog" : undefined} aria-modal={full || undefined} aria-label={full ? "Layar penuh" : undefined}>
          <div id="studio-view" className="camera-stage" style={{ maxWidth: showResult ? undefined : (sourceSize.width / sourceSize.height * (full ? 74 : 58)) + "dvh", aspectRatio: showResult ? sheet.width / sheet.height : sourceSize.width / sourceSize.height }} >
            <video ref={videoRef} autoPlay muted playsInline className={`camera-video ${ready ? "is-ready" : ""}`} style={{ filter, transform: correctMirror ? "scaleX(-1)" : "none" }} onResize={event => { const video = event.currentTarget; if (video.videoWidth) setSourceSize({ width: video.videoWidth, height: video.videoHeight }); }} />
            {flash && busy && !paused && (countdown === 1 || countdown === null || !timer) && <div className="flash-ring" />}
            {ready && pose && !showResult && <span className="pose-tip">{poses[pose][activeIndex % 3]}</span>}
            {ready && <div className="crop-guide" data-frame={activeIndex + 1} style={{ left: `${crop.x / sourceSize.width * 100}%`, top: `${crop.y / sourceSize.height * 100}%`, width: `${crop.width / sourceSize.width * 100}%`, height: `${crop.height / sourceSize.height * 100}%` }}><span>Area foto · {activeIndex + 1}/{count}</span><i /><i /><i /><i /></div>}
            {!ready && !showResult && <div className="camera-empty"><div className="standby-print"><TemplatePreview options={options} /></div><div><h2>Kamera belum aktif</h2><p>Ambil foto atau pilih dari galeri.<br />Foto diproses di perangkat ini.</p><button ref={shutter} className="primary" disabled={locked} onClick={() => void startCamera()}>{starting ? "Menghubungkan kamera…" : "Aktifkan kamera"}</button></div></div>}
            {ready && busy && <div className="capture-overlay" role="status"><strong>{paused ? "Ⅱ" : countdown ?? (recording ? "●" : "")}</strong><span>{paused ? "Sesi dijeda" : recording ? "Live Photo · tahan pose" : `Foto ${activeIndex + 1} dari ${count}`}</span></div>}
            {ready && <div className="camera-status"><span className="status-dot" />{busy ? paused ? "Dijeda" : "Memotret" : "Kamera siap"}</div>}
            {showResult && <div className="result-stage"
              onTouchStart={event => {
                if (!full || event.touches.length !== 2) return;
                const a = event.touches[0], b = event.touches[1];
                pinch.current = {distance:Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY),zoom};
              }}
              onTouchMove={event => {
                if (!full || event.touches.length !== 2 || !pinch.current.distance) return;
                const a = event.touches[0], b = event.touches[1];
                setZoom(Math.min(3,Math.max(1,pinch.current.zoom*Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY)/pinch.current.distance)));
              }}
              onClick={() => { if (!full) setFull(true); }}>
              <Image src={preview} alt={`Lembar foto ${layout.name}`} width={sheet.width} height={sheet.height} unoptimized style={full ? {width: `calc(min(100cqw, ${100 * sheet.width / sheet.height}cqh) * ${zoom})`} : undefined} />
            </div>}
            {!showResult && ready && !busy && <button className="orientation-control" aria-pressed={correctMirror} title="Aktifkan jika tulisan di kamera terlihat terbalik" onClick={() => {
              const next = !correctMirror;
              setCorrectMirror(next);
              try { localStorage.setItem("luma-camera-correction", String(next)); } catch { /* Session-only preference. */ }
            }} aria-label="Koreksi kiri-kanan">↔ Mirror{correctMirror ? " ✓" : ""}</button>}
          </div>
          {full && error && <div role="alert" className="message error">{error}</div>}
          <div className="view-tools">
            {!full && !busy && !showResult && <button className="mobile-close" onClick={() => {
              setDrawer(true);
              requestAnimationFrame(() => document.querySelector(".capture-settings")?.scrollIntoView({block:"nearest"}));
            }}>Timer · {timer}s</button>}
            {(ready || showResult || full) && <button ref={enlarge} onClick={() => { setFull(!full); setZoom(1); }}>{full ? "Tutup layar penuh" : "⛶ Perbesar"}</button>}
            {full && showResult && <label>Zoom <input type="range" min="1" max="3" step=".1" value={zoom} onChange={e => setZoom(+e.target.value)} /></label>}
            {ready && !busy && <>
              <button disabled={locked} onClick={() => { stopCamera(); setRear(!rear); void startCamera(!rear); }}>Balik kamera</button>
              <button disabled={locked} onClick={() => { stopCamera(); setShowCamera(false); }}>Matikan kamera</button>
            </>}
          </div>
          <div className="capture-bar"><div><strong>{filled} / {count} foto</strong><span>{layout.name} · {timer === 0 ? "Tanpa timer" : `${timer} detik / foto`}</span></div>
            {busy ? <div className="capture-actions"><button className="primary" onClick={() => { if (paused) controlRef.current?.resume(); else controlRef.current?.pause(); setPaused(!paused); }}>{paused ? "Lanjutkan" : "Jeda"}</button><button onClick={() => { controlRef.current?.cancel(); setNotice(replacement ? "Foto ulang dibatalkan. Hasil sebelumnya tetap tersimpan." : "Sesi dihentikan. Foto yang sudah diambil tetap tersimpan."); }}>Berhenti</button></div>
              : (ready || filled > 0) && <button ref={shutter} className={filled === count ? "shutter" : "primary shutter"} disabled={locked} onClick={() => void capture(undefined, filled === count)}><span aria-hidden="true">{filled === count ? "↻" : "●"}</span>{filled === count ? "Foto ulang semua" : filled > 0 ? `Isi ${count - filled} frame kosong` : "Mulai foto"}</button>}
          </div>
          </div>
          <div className="review-actions" inert={full} hidden={full}>{showResult && exportActions}</div>
          <div inert={full} hidden={full}>
          <div className="shots-heading"><h2>Foto dalam sesi ini</h2><span>Ulangi satu foto tanpa mengulang semuanya.</span></div>
          <div className="shot-list" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 180px))` }}>{sheet.slots.map((slot, i) => <FramePreview key={`${layout.id}-${i}`} crop={options.crops?.[i]} swap={swap} shot={visibleShots[i] ?? null} index={i} ratio={slot.width / slot.height} filter={filter} busy={locked} active={busy && activeIndex === i} onDelete={() => deleteShot(i)} onRetake={() => void capture(i)} />)}</div>
          {filled > 0 && <details className="adjust">
            <summary>Atur urutan & potong foto</summary>
            <fieldset disabled={locked}>
              <label>Foto <select value={selected} onChange={e => setEditIndex(+e.target.value)}>
                {layout.slots.map((_, i) => <option value={i} key={i}>{i + 1}</option>)}
              </select></label>
              <button disabled={!selected} onClick={() => swap(selected,selected-1)}>← Geser</button>
              <button disabled={selected === count-1} onClick={() => swap(selected,selected+1)}>Geser →</button>
              {shots[selected] && (["zoom","x","y"] as const).map(key => <label key={key}>
                {{zoom:"Zoom",x:"Horizontal",y:"Vertikal"}[key]}
                <input type="range" min={key==="zoom"?1:0} max={key==="zoom"?3:1} step=".01" value={cropEdit[key]} onChange={event => {
                  const crops = [...(options.crops ?? [])];
                  crops[selected] = {...cropEdit,[key]:+event.target.value};
                  changeOptions({crops});
                }} />
              </label>)}
              <button onClick={() => { checkpoint(); clearCrop(selected); }}>Reset potongan</button>
            </fieldset>
          </details>}
          {frames.some(item => item.clip) && <p className="live-hint">Arahkan kursor ke Live untuk memutar video. Di ponsel, ketuk Live. Tombol ↓ mengunduh video asli.</p>}
          <p className="session-notice" role="status" aria-live="polite">{notice}</p>
          </div>
        </section>
        <aside inert={full} id="studio-settings" className={drawer ? "settings-panel open" : "settings-panel"} aria-label="Pengaturan dan hasil">
          <div className="panel-heading"><h2>{showResult ? "Edit hasil" : "Atur sesimu"}</h2><button className="mobile-close" onClick={() => setDrawer(false)}>Selesai</button><span>{count} frame</span></div>
          <div className="tool-tabs" role="group" aria-label="Alat editor">{tools.map(tool => <button key={tool} aria-pressed={activeTool === tool} onClick={() => openTools(tool)}>{tool}</button>)}</div>
          <div className="sheet-body">
          <fieldset className="editor-controls" disabled={locked}><legend className="sr-only">{activeTool}</legend>
            {activeTool === "Layout" && <>
              <div className="template-actions">
                <button onClick={() => { openTools("Bingkai"); setShowCollages(true); }}>Lihat kolase</button>
                <button aria-pressed={favorite} onClick={() => {
                  const next = favorite ? favorites.filter(item => item.layout !== layout.id || item.frame !== options.frame) : [...favorites, { layout: options.layout, frame: options.frame, filter: options.filter, intensity: options.intensity, brightness: options.brightness, sticker: options.sticker, stickerPose: options.stickerPose, background: options.background }];
                  try { localStorage.setItem("luma-favorites", JSON.stringify(next)); setFavorites(next); }
                  catch { setError("Favorit gagal disimpan."); }
                }}>{favorite ? "♥ Favorit" : "♡ Favorit"}</button>
              </div>
              {favorites.map(item => <button key={item.layout + item.frame} onClick={() => changeOptions({ intensity:100, stickerPose:undefined, background:undefined, ...item })}>♥ {getLayout(item.layout).name} · {frameOptions.find(f => f.id === item.frame)?.label}</button>)}
              <div className="layout-options">{layouts.map(item => <button key={item.id} className={item.id === options.layout ? "selected" : ""} aria-pressed={item.id === options.layout} onClick={() => changeOptions({ layout: item.id })}><LayoutThumbnail layout={item} /><span><strong>{item.name}</strong><small>{item.description}</small></span>{item.id === options.layout && <span className="selection-check">✓</span>}</button>)}</div>
              <details><summary>Acak template sesuai suasana</summary>
                {Object.entries(moods).map(([name, choices]) => <button key={name} onClick={() => {
                  const pool = choices.filter(id => id !== layout.id);
                  changeOptions({layout:pool[Math.floor(Math.random()*pool.length)], filter: name==="Romantis"?"rose":name==="Retro"?"golden":name==="Ceria"?"vivid":"mono", frame:name==="Retro"?"film":"clean", intensity:100});
                }}>{name}</button>)}
              </details>
            </>}
            {activeTool === "Filter" && <><label>Intensitas {options.intensity ?? 100}% <input type="range" min="0" max="100" value={options.intensity ?? 100} onChange={e => changeOptions({intensity:+e.target.value})} /></label><div className="filter-options">{filterOptions.map(item => <button key={item.id} aria-pressed={options.filter === item.id} className={options.filter === item.id ? "selected" : ""} onClick={() => changeOptions({ filter: item.id })}><span className="filter-swatch" style={{ background: item.tone }}>{<Image src={samplePhoto || "/sample.jpg"} alt="" fill unoptimized style={{ objectFit: "cover", filter: item.css }} />}</span><span>{item.label}</span></button>)}</div></>}
            {activeTool === "Bingkai" && <>
              <div className="frame-groups">
                <button aria-pressed={!showCollages} onClick={() => setShowCollages(false)}>Klasik & vintage</button>
                <button aria-pressed={showCollages} onClick={() => setShowCollages(true)}>Kolase</button>
              </div>
              {showCollages ? <div className="choice-options frame-options" key="collages">
                {collages.map(item => <button key={item.id} aria-pressed={layout.id === item.id} className={layout.id === item.id ? "selected" : ""} onClick={() => changeOptions({ layout: item.id, frame: "clean" })}>
                  <FrameSample layout={item.id} frame="clean" />
                  <strong>{item.name}</strong><small>{item.description}</small>
                </button>)}
              </div> : <div className="choice-options frame-options" key="standard">{frameOptions.map(item =>
              <button key={item.id} aria-pressed={!collage && options.frame === item.id} className={!collage && options.frame === item.id ? "selected" : ""} onClick={() => changeOptions(collage ? { layout: standardLayout.id, frame: item.id } : { frame: item.id })}>
                <FrameSample key={standardLayout.id} layout={standardLayout.id} frame={item.id} />
                <strong>{item.label}</strong><small>{item.description}</small>
              </button>
            )}</div>}{(showCollages ? collage : vintage) && <div className="frame-caption">
              <label><input type="checkbox" checked={options.showFrameTitle !== false} onChange={e => changeOptions({ showFrameTitle: e.target.checked })} /> Tampilkan judul</label>
              <label htmlFor="frame-title">Judul bingkai</label>
              <input id="frame-title" type="text" maxLength={titleLimit} placeholder={collage?.name ?? vintage?.label} value={options.frameTitle ?? ""} disabled={options.showFrameTitle === false} onChange={e => changeOptions({ frameTitle: e.target.value })} />
            </div>}</>}
            {activeTool === "Stiker" && <div className="choice-options">{stickerOptions.map(item => <button key={item.id} aria-pressed={options.sticker === item.id} className={options.sticker === item.id ? "selected" : ""} onClick={() => changeOptions({ sticker: item.id })}><span className="sticker-glyph">{item.glyph}</span>{item.label}</button>)}</div>}
            {activeTool === "Stiker" && options.sticker !== "none" && <div className="adjust">
              <div className="sticker-pad" onPointerDown={e => e.currentTarget.setPointerCapture(e.pointerId)} onPointerMove={e => {
                if (!e.currentTarget.hasPointerCapture(e.pointerId)) return;
                const box = e.currentTarget.getBoundingClientRect();
                const clamp = (n:number) => Math.max(.05,Math.min(.95,n));
                changeOptions({stickerPose:{...stickerPose,x:clamp((e.clientX-box.left)/box.width),y:clamp((e.clientY-box.top)/box.height)}});
              }}>
                Geser stiker
                <span style={{left:stickerPose.x*100+"%",top:stickerPose.y*100+"%",fontSize:stickerPose.size*140,transform:"translate(-50%,-50%) rotate("+stickerPose.angle+"deg)"}}>{stickerOptions.find(s => s.id === options.sticker)?.glyph}</span>
              </div>
              {(["x","y","size","angle"] as const).map(key => <label key={key}>{{x:"Horizontal",y:"Vertikal",size:"Ukuran",angle:"Rotasi"}[key]}
                <input type="range" min={key==="angle"?-180:.05} max={key==="angle"?180:key==="size"?.5:.95} step={key==="angle"?1:.01} value={stickerPose[key]} onChange={e => changeOptions({stickerPose:{...stickerPose,[key]:+e.target.value}})} />
              </label>)}
            </div>}
            {activeTool === "Cahaya" && <div className="lighting-control"><label htmlFor="brightness">Kecerahan <output>{options.brightness}%</output></label><input id="brightness" type="range" min="60" max="140" step="5" value={options.brightness} onChange={event => changeOptions({ brightness: Number(event.target.value) })} /><button onClick={() => changeOptions({ brightness: 100 })}>Reset cahaya</button></div>}
            <details className="adjust">
              <summary>Teks, tanggal & warna</summary>
              <label>Teks foto <input type="text" maxLength={45} placeholder="Tambahkan teks" value={options.caption ?? ""} onChange={e => changeOptions({ caption:e.target.value })} /></label>
              <label>Font <select value={options.font ?? "Georgia"} onChange={e => changeOptions({font:e.target.value})}>{["Georgia","Arial","monospace","cursive"].map(font => <option key={font}>{font}</option>)}</select></label>
              <label><input type="checkbox" checked={!!options.stamp} onChange={e => changeOptions({stamp:e.target.checked?new Date().toLocaleDateString("id-ID"):undefined})} /> Cetak tanggal hari ini</label>
              {!vintage && !collage && <label>Warna kertas <input type="color" value={options.background ?? "#fffaf5"} onChange={e=>changeOptions({background:e.target.value})} /><button onClick={()=>changeOptions({background:undefined})}>Reset</button></label>}
            </details>
          </fieldset>
          <fieldset className="capture-settings" disabled={locked}><legend>Timer per foto</legend><div className="timer-options">{[0, 3, 5, 10].map(value => <button key={value} aria-pressed={timer === value} className={timer === value ? "selected" : ""} onClick={() => setTimer(value)}>{value === 0 ? "Tanpa" : `${value} dtk`}</button>)}</div><label className="live-setting"><span><strong>Live Photo</strong><small>{economy ? "Matikan hemat daya untuk merekam" : "Rekam 1,4 detik sebelum foto, termasuk tanpa timer"}</small></span><input type="checkbox" disabled={economy} checked={live} onChange={event => setLive(event.target.checked)} /></label>
            <details className="adjust"><summary>Pose & kamera</summary>
              <label>Panduan pose <select value={pose ?? ""} onChange={e => setPose(e.target.value as keyof typeof poses || undefined)}><option value="">Mati</option>{Object.keys(poses).map(name => <option key={name}>{name}</option>)}</select></label>
              <label><input type="checkbox" checked={flash} onChange={e=>setFlash(e.target.checked)} /> Flash layar</label>
              <label><input type="checkbox" checked={sound} onChange={e=>setSound(e.target.checked)} /> Suara timer dan rana</label>
              <label><input type="checkbox" checked={economy} onChange={e=>{setEconomy(e.target.checked);if(e.target.checked)setLive(false);if(ready){stopCamera();setShowCamera(false);}}} /> Hemat daya · 640 px</label>
              <p>Tekan spasi untuk memulai saat fokus di luar tombol.</p>
            </details>
          </fieldset>
          <button className="mobile-close" onClick={() => setDrawer(false)}>Kembali ke studio</button>
          <section className="print-section" hidden={showResult} aria-label="Hasil cetak"><div className="panel-heading"><h2>Hasilmu</h2><span>{rendering ? "Memproses…" : `${filled}/${count} terisi`}</span></div><div className="print-preview" aria-busy={rendering}>{preview && <Image src={preview} alt={`Hasil ${layout.name} dengan ${count} slot foto`} width={sheet.width} height={sheet.height} unoptimized />}</div>{!showResult && exportActions}{filled !== count && <p className="export-hint">Isi semua {count} frame untuk mengunduh hasil lengkap.</p>}</section>
          </div>
        </aside>
      </div>
      <footer inert={full} className="studio-footer"><div><strong>{storageMessage}</strong><p>{expiresAt ? `Tersedia sampai ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(expiresAt)}.` : "Sesi disimpan selama 24 jam sejak foto terakhir."} Menghapus data browser juga menghapus sesi.</p></div><button disabled={locked || !shots.some(Boolean)} onClick={() => setConfirmClear(true)}>Hapus sesi</button><button disabled={locked || !shots.some(Boolean)} onClick={() => void run(() => switchDraft())}>Sesi baru</button></footer>
    </main>
    {undoMessage && past.length > 0 && <div className="undo-toast" role="status">{undoMessage} <button disabled={locked} onClick={() => undo()}>Batalkan hapus</button></div>}
    <dialog ref={library} onClose={() => {setArchives([]); setRemoving(undefined);}}>
      <h2>Memori</h2>
      <p>Sesi lama tersedia hingga 24 jam sejak foto terakhir. Gunakan Sesi baru untuk mengarsipkan sesi aktif.</p>
      <Link href="/account">Buka memori akun</Link>
      {archives.length === 0 && <p>Belum ada sesi lama di perangkat ini.</p>}
      {archives.map(item => <div key={item.expiresAt} className="archive">
        <Image alt="" width={68} height={56} unoptimized src={item.shots.find(Boolean)!.photo} />
        <button disabled={working} onClick={() => void run(() => switchDraft(item))}>{getLayout(item.options.layout).name} · {new Date(item.expiresAt-DRAFT_TTL).toLocaleString("id-ID")}</button>
        {removing === item.expiresAt ? <>
          <button disabled={working} onClick={() => setRemoving(undefined)}>Batal</button>
          <button disabled={working} className="danger" onClick={() => void run(async () => {
            await removeDraft(item);
            setArchives(await listDrafts());
            setRemoving(undefined);
          })}>Ya, hapus</button>
        </> : <button disabled={working} onClick={() => setRemoving(item.expiresAt)}>Hapus</button>}
      </div>)}
      <button onClick={() => library.current?.close()}>Tutup</button>
    </dialog>
    <dialog ref={clearDialog} onCancel={() => setConfirmClear(false)} onClick={event => { if (event.target === event.currentTarget) setConfirmClear(false); }}><h2>Hapus sesi ini?</h2><p>Foto dan Live Photo di perangkat ini akan dihapus. Unduh hasil yang ingin disimpan terlebih dahulu.</p><div className="dialog-actions"><button autoFocus onClick={() => setConfirmClear(false)}>Kembali</button><button className="danger" onClick={reset}>Hapus sesi</button></div></dialog>
  </div>;
}
