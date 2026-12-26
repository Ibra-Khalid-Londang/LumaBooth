"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { composePhotoboothExport, filterOptions, frameOptions, stickerOptions, imageFilter, paintFrameSample, type ExportOptions } from "../editor/canvas";
import { collages, layouts, getLayout, cropRect, type Layout } from "../editor/layouts";
import { findVintage, framedLayout, titleLimit } from "../editor/vintage-frames";
import { CaptureControl, recordCameraMoment, snapshot, supportsRecording } from "./capture";
import { readDraft, writeDraft, clearDraft, DRAFT_TTL, type Shot, type Draft } from "./draft";
import FramePreview, { downloadFile } from "./FramePreview";
import { saveMemory } from "./memory";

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
  const layout = getLayout(options.layout);
  const collage = collages.find(item => item.id === layout.id);
  const standardLayout = collage ? layouts.find(item => item.slots.length === layout.slots.length)! : layout;
  const vintage = findVintage(options.frame);
  const sheet = framedLayout(layout, vintage);
  const count = layout.slots.length;
  const visibleShots = replacement ?? shots;
  const filled = layout.slots.filter((_, i) => visibleShots[i]).length;
  const showResult = filled === count && !busy && !showCamera && Boolean(preview);
  const activeSlot = layout.slots[Math.min(activeIndex, count - 1)];
  const crop = cropRect(sourceSize.width, sourceSize.height, activeSlot.width / activeSlot.height);
  const samplePhoto = visibleShots.find(shot => shot)?.photo;
  const filter = imageFilter(options);
  const resultReady = renderedInput?.shots === shots && renderedInput?.options === options;

  useEffect(() => {
    mountedRef.current = true;
    let canceled = false;
    void readDraft().then(draft => {
      if (canceled) return;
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
      controlRef.current?.cancel(); setShots([]); setExpiresAt(0);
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

  const startCamera = async () => {
    if (streamRef.current && videoRef.current && videoRef.current.readyState >= 2) return true;
    const request = ++cameraRequest.current;
    setStarting(true); setError("");
    let stream: MediaStream | null = null;
    try {
      if (!navigator.mediaDevices?.getUserMedia) throw new Error("Kamera memerlukan HTTPS atau localhost dan browser yang mendukung akses kamera.");
      stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "user" }, width: { ideal: 1280 }, height: { ideal: 720 } } });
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
    setBusy(true); setPaused(false); setError(""); setNotice("");
    try {
      if (!await startCamera()) return;
      const pending = [...shots];
      if (repeatAll) setReplacement(Array(count).fill(null));
      const indices = onlyIndex === undefined ? layout.slots.map((_, i) => i).filter(i => repeatAll || !shots[i]) : [onlyIndex];
      for (const index of indices) {
        setActiveIndex(index);
        const liveDuration = live && supportsRecording() ? 1400 : 0;
        await control.wait(Math.max(0, timer * 1000 - liveDuration), (_, remaining) => setCountdown(Math.ceil((remaining + liveDuration) / 1000) || null));
        setCountdown(null);
        let clip: Blob | null = null;
        if (liveDuration && streamRef.current && videoRef.current) {
          setRecording(true);
          clip = await recordCameraMoment(videoRef.current, streamRef.current, correctMirror, control, value => setCountdown(timer ? value || null : null));
          setRecording(false);
        }
        await control.wait(0);
        if (!videoRef.current) throw new Error("Kamera terputus.");
        const shot = { photo: snapshot(videoRef.current, correctMirror), clip };
        pending[index] = shot;
        if (repeatAll) {
          setReplacement(previous => (previous ?? []).map((old, i) => i === index ? shot : old));
        } else {
          setShots([...pending]);
          setExpiresAt(Date.now() + DRAFT_TTL);
        }
        await control.wait(180);
      }
      if (repeatAll) {
        setShots(pending);
        setExpiresAt(Date.now() + DRAFT_TTL);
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
    if (busy) return;
    setOptions(previous => ({ ...previous, ...changes }));
    if (changes.layout) {
      setActiveIndex(0);
      setNotice("Layout diperbarui. Foto mengikuti urutan slot. Foto lainnya tetap disimpan jika kamu kembali ke layout sebelumnya.");
    }
  };
  const deleteShot = (index: number) => {
    setShots(previous => previous.map((shot, i) => i === index ? null : shot));
    setActiveIndex(index); setNotice(`Frame ${index + 1} kosong. Tekan tombol ulang pada slot untuk mengisinya.`);
  };
  const reset = () => {
    setShots([]); setExpiresAt(0); setActiveIndex(0); setNotice("Sesi baru siap."); setConfirmClear(false);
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
  const exportActions = <div className="export-actions">
    <button className="primary" disabled={!canExport} onClick={() => downloadFile(preview, `luma-${layout.id}.jpg`)}>Unduh JPG</button>
    <button disabled={!canExport} onClick={() => void share()}>Bagikan</button>
    {filled === count && (owner
      ? <button className="memory-action" disabled={!canExport || saving || saved === renderedInput} onClick={() => void saveToAccount()}>{saving ? "Menyimpan…" : saved && saved === renderedInput ? "Tersimpan di akun" : "Simpan ke akun"}</button>
      : <Link className="memory-action" href="/login">Masuk untuk menyimpan memori</Link>)}
  </div>;

  return <div className="booth-shell">
    <a className="skip-link" href="#studio">Langsung ke studio</a>
    <header className="topbar"><Link className="brand" href="/">luma<span>booth</span><span className="brand-period">.</span></Link><span className="header-note">Studio foto</span><Link className="account-link" href="/account">Akun saya</Link></header>
    <main id="studio" className="studio">
      <div className="studio-heading"><div><h1>{showResult ? "Hasil fotomu" : "Studio kamera"}</h1><p>{layout.name} · {count} frame</p></div>
        {filled === count && preview && !busy && <button type="button" role="switch" aria-label="Lihat kamera" aria-checked={showCamera}
          aria-controls="studio-view" className="view-switch" disabled={starting}
          onClick={async () => { if (showCamera) setShowCamera(false); else if (await startCamera()) setShowCamera(true); }}>
          <svg aria-hidden="true" viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <rect x="6" y="2" width="12" height="15" rx="6" /><path d="m9 10 4-4m-1 6 3-3M12 17v4m-4 1h8" />
          </svg><span>Kamera</span><span aria-hidden="true" className="switch-track" />
        </button>}
      </div>
      {error && <div className="message error" role="alert">{error}<button aria-label="Tutup pesan error" onClick={() => setError("")}>×</button></div>}
      <div className="workspace">
        <section id="camera" className="camera-column" aria-label="Studio kamera">
          <a className="mobile-jump" href="#studio-settings">Atur layout, filter, dan timer ↓</a>
          <div id="studio-view" className="camera-stage" style={{ aspectRatio: sourceSize.width / sourceSize.height }}>
            <video ref={videoRef} autoPlay muted playsInline className={`camera-video ${ready ? "is-ready" : ""}`} style={{ filter, transform: correctMirror ? "scaleX(-1)" : "none" }} onResize={event => { const video = event.currentTarget; if (video.videoWidth) setSourceSize({ width: video.videoWidth, height: video.videoHeight }); }} />
            {ready && <div className="crop-guide" data-frame={activeIndex + 1} style={{ left: `${crop.x / sourceSize.width * 100}%`, top: `${crop.y / sourceSize.height * 100}%`, width: `${crop.width / sourceSize.width * 100}%`, height: `${crop.height / sourceSize.height * 100}%` }}><span>Area foto · {activeIndex + 1}/{count}</span><i /><i /><i /><i /></div>}
            {!ready && !showResult && <div className="camera-empty"><div className="standby-print"><LayoutThumbnail layout={layout} /></div><h2>Kamera belum aktif</h2><p>Aktifkan kamera depan untuk mulai.<br />Foto diproses di perangkat ini.</p><button className="primary" disabled={starting || !hydrated || busy} onClick={() => void startCamera()}>{starting ? "Menghubungkan kamera…" : "Aktifkan kamera"}</button></div>}
            {ready && busy && <div className="capture-overlay" role="status"><strong>{paused ? "Ⅱ" : countdown ?? (recording ? "●" : "")}</strong><span>{paused ? "Sesi dijeda" : recording ? "Live Photo · tahan pose" : `Foto ${activeIndex + 1} dari ${count}`}</span></div>}
            {ready && <div className="camera-status"><span className="status-dot" />{busy ? paused ? "Dijeda" : "Memotret" : "Kamera siap"}</div>}
            {showResult && <div className="result-stage">
              <Image src={preview} alt={`Lembar foto ${layout.name}`} width={sheet.width} height={sheet.height} unoptimized />
            </div>}
            {!showResult && ready && !busy && <button className="orientation-control" aria-pressed={correctMirror} title="Aktifkan jika tulisan di kamera terlihat terbalik" onClick={() => {
              const next = !correctMirror;
              setCorrectMirror(next);
              try { localStorage.setItem("luma-camera-correction", String(next)); } catch { /* Session-only preference. */ }
            }}>Koreksi kiri-kanan{correctMirror ? " ✓" : ""}</button>}
          </div>
          <div className="capture-bar"><div><strong>{filled} / {count} foto</strong><span>{layout.name} · {timer === 0 ? "Tanpa timer" : `${timer} detik / foto`}</span></div>
            {busy ? <div className="capture-actions"><button className="primary" onClick={() => { if (paused) controlRef.current?.resume(); else controlRef.current?.pause(); setPaused(!paused); }}>{paused ? "Lanjutkan" : "Jeda"}</button><button onClick={() => { controlRef.current?.cancel(); setNotice(replacement ? "Foto ulang dibatalkan. Hasil sebelumnya tetap tersimpan." : "Sesi dihentikan. Foto yang sudah diambil tetap tersimpan."); }}>Berhenti</button></div>
              : <button className="primary shutter" disabled={starting || !hydrated} onClick={() => void capture(undefined, filled === count)}><span aria-hidden="true">●</span>{filled === count ? "Foto ulang semua" : filled > 0 ? `Isi ${count - filled} frame kosong` : "Mulai foto"}</button>}
          </div>
          {showResult && exportActions}
          <div className="shots-heading"><h2>Foto dalam sesi ini</h2><span>Ulangi satu foto tanpa mengulang semuanya.</span></div>
          <div className="shot-list" style={{ gridTemplateColumns: `repeat(${count}, minmax(0, 180px))` }}>{layout.slots.map((slot, i) => <FramePreview key={`${layout.id}-${i}`} shot={visibleShots[i] ?? null} index={i} ratio={slot.width / slot.height} filter={filter} busy={busy || starting || !hydrated} active={busy && activeIndex === i} onDelete={() => deleteShot(i)} onRetake={() => void capture(i)} />)}</div>
          <p className="live-hint">Arahkan kursor ke Live untuk memutar video. Di ponsel, ketuk Live. Tombol ↓ mengunduh video asli.</p>
          <p className="session-notice" role="status" aria-live="polite">{notice}</p>
        </section>
        <aside id="studio-settings" className="settings-panel" aria-label="Pengaturan dan hasil">
          <div className="panel-heading"><h2>Atur sesimu</h2><span>{count} frame</span></div>
          <div className="tool-tabs" role="group" aria-label="Alat editor">{tools.map(tool => <button key={tool} aria-pressed={activeTool === tool} onClick={() => { setActiveTool(tool); setShowCollages(Boolean(collage)); }}>{tool}</button>)}</div>
          <fieldset className="editor-controls" disabled={busy || !hydrated}><legend className="sr-only">{activeTool}</legend>
            {activeTool === "Layout" && <div className="layout-options">{layouts.map(item => <button key={item.id} className={item.id === options.layout ? "selected" : ""} aria-pressed={item.id === options.layout} onClick={() => changeOptions({ layout: item.id })}><LayoutThumbnail layout={item} /><span><strong>{item.name}</strong><small>{item.description}</small></span>{item.id === options.layout && <span className="selection-check">✓</span>}</button>)}</div>}
            {activeTool === "Filter" && <div className="filter-options">{filterOptions.map(item => <button key={item.id} aria-pressed={options.filter === item.id} className={options.filter === item.id ? "selected" : ""} onClick={() => changeOptions({ filter: item.id })}><span className="filter-swatch" style={{ background: item.tone }}>{samplePhoto && <Image src={samplePhoto} alt="" fill unoptimized style={{ objectFit: "cover", filter: item.css }} />}</span><span>{item.label}</span></button>)}</div>}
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
            {activeTool === "Cahaya" && <div className="lighting-control"><label htmlFor="brightness">Kecerahan <output>{options.brightness}%</output></label><input id="brightness" type="range" min="60" max="140" step="5" value={options.brightness} onChange={event => changeOptions({ brightness: Number(event.target.value) })} /><button onClick={() => changeOptions({ brightness: 100 })}>Reset cahaya</button></div>}
          </fieldset>
          <fieldset className="capture-settings" disabled={busy}><legend>Timer per foto</legend><div className="timer-options">{[0, 3, 5, 10].map(value => <button key={value} aria-pressed={timer === value} className={timer === value ? "selected" : ""} onClick={() => setTimer(value)}>{value === 0 ? "Tanpa" : `${value} dtk`}</button>)}</div><label className="live-setting"><span><strong>Live Photo</strong><small>Simpan gerakan singkat sebelum foto</small></span><input type="checkbox" checked={live} onChange={event => setLive(event.target.checked)} /></label></fieldset>
          <a className="mobile-jump" href="#camera">↑ Kembali ke kamera</a>
          <section className="print-section" hidden={showResult} aria-label="Hasil cetak"><div className="panel-heading"><h2>Hasilmu</h2><span>{rendering ? "Memproses…" : `${filled}/${count} terisi`}</span></div><div className="print-preview" aria-busy={rendering}>{preview && <Image src={preview} alt={`Hasil ${layout.name} dengan ${count} slot foto`} width={sheet.width} height={sheet.height} unoptimized />}</div>{!showResult && exportActions}{filled !== count && <p className="export-hint">Isi semua {count} frame untuk mengunduh hasil lengkap.</p>}</section>
        </aside>
      </div>
      <footer className="studio-footer"><div><strong>{storageMessage}</strong><p>{expiresAt ? `Tersedia sampai ${new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(expiresAt)}.` : "Sesi disimpan selama 24 jam sejak foto terakhir."} Menghapus data browser juga menghapus sesi.</p></div><button disabled={busy || !shots.some(Boolean)} onClick={() => setConfirmClear(true)}>Hapus sesi</button>{ready && <button disabled={busy} onClick={() => { cameraRequest.current++; streamRef.current?.getTracks().forEach(track => track.stop()); streamRef.current = null; if (videoRef.current) videoRef.current.srcObject = null; setReady(false); setShowCamera(true); }}>Matikan kamera</button>}</footer>
    </main>
    <dialog ref={clearDialog} onCancel={() => setConfirmClear(false)} onClick={event => { if (event.target === event.currentTarget) setConfirmClear(false); }}><h2>Hapus sesi ini?</h2><p>Foto dan Live Photo di perangkat ini akan dihapus. Unduh hasil yang ingin disimpan terlebih dahulu.</p><div className="dialog-actions"><button autoFocus onClick={() => setConfirmClear(false)}>Kembali</button><button className="danger" onClick={reset}>Hapus sesi</button></div></dialog>
  </div>;
}
