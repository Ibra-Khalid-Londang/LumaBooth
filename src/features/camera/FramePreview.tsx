"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import type { Crop } from "../editor/canvas";
import type { Shot } from "./draft";

export function downloadFile(url: string, name: string) {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = name;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}

export default function FramePreview({ shot, index, ratio, filter, busy, active, crop, swap, onDelete, onRetake }: {
  shot: Shot | null; index: number; ratio: number; filter: string; busy: boolean; active: boolean;
  crop?: Crop; swap: (a: number, b: number) => void;
  onDelete: () => void; onRetake: () => void;
}) {
  const video = useRef<HTMLVideoElement>(null);
  const wantsPlay = useRef(false);
  const [clipUrl, setClipUrl] = useState("");
  const [playing, setPlaying] = useState(false);
  useEffect(() => {
    const url = shot?.clip ? URL.createObjectURL(shot.clip) : "";
    const id = setTimeout(() => { setClipUrl(url); setPlaying(false); }, 0);
    return () => { clearTimeout(id); if (url) URL.revokeObjectURL(url); };
  }, [shot]);
  const stop = () => {
    wantsPlay.current = false;
    video.current?.pause();
    if (video.current) video.current.currentTime = 0;
    setPlaying(false);
  };
  const play = () => {
    if (!video.current) return;
    wantsPlay.current = true;
    void video.current.play().then(() => {
      if (wantsPlay.current) setPlaying(true);
      else video.current?.pause();
    }).catch(() => setPlaying(false));
  };
  const position = crop ? crop.x * 100 + "% " + crop.y * 100 + "%" : "center";
  const mediaStyle = { filter, objectPosition: position, transformOrigin: position, transform: crop ? "scale(" + crop.zoom + ")" : "none" };
  return <article draggable={!!shot && !busy}
    onDragStart={event => event.dataTransfer.setData("application/x-luma-slot", String(index))}
    onDragOver={event => { if (!busy) event.preventDefault(); }}
    onDrop={event => {
      event.preventDefault();
      const from = event.dataTransfer.getData("application/x-luma-slot");
      if (!busy && /^[0-3]$/.test(from)) swap(Number(from),index);
    }} className={`shot-card ${active ? "is-active" : ""}`} aria-label={`Frame ${index + 1}`}>
    <div className="shot-media" style={{ aspectRatio: ratio }}>
      {shot ? <Image src={shot.photo} alt={`Foto ${index + 1}`} fill unoptimized sizes="220px" draggable={false} style={{ objectFit: "cover", ...mediaStyle }} /> : <span className="slot-empty">{String(index + 1).padStart(2, "0")}</span>}
      {clipUrl && <video ref={video} src={clipUrl} muted playsInline loop preload="metadata" className={playing ? "is-playing" : ""} style={mediaStyle} />}
      {clipUrl && <button type="button" className="live-button" aria-label={`${playing ? "Jeda" : "Putar"} Live Photo frame ${index + 1}`} aria-pressed={playing}
        onPointerEnter={event => { if (event.pointerType === "mouse") play(); }} onPointerLeave={event => { if (event.pointerType === "mouse") stop(); }} onFocus={event => { if (event.currentTarget.matches(":focus-visible")) play(); }} onBlur={stop}
        onClick={() => { if (playing) stop(); else play(); }}>
        {playing ? "Ⅱ" : "▷"} Live
      </button>}
    </div>
    <div className="shot-tools"><span>{String(index + 1).padStart(2, "0")}</span>
      <button type="button" onClick={onRetake} disabled={busy} aria-label={`${shot ? "Ulangi" : "Ambil"} frame ${index + 1}`} title={shot ? "Foto ulang frame ini" : "Isi frame ini"}>↻</button>
      <button type="button" onClick={onDelete} disabled={busy || !shot} aria-label={`Hapus frame ${index + 1}`} title="Hapus foto">×</button>
      {clipUrl && <button type="button" aria-label={`Unduh video frame ${index + 1}`} title="Unduh video asli" onClick={() => downloadFile(clipUrl, `luma-frame-${index + 1}.${shot?.clip?.type.includes("mp4") ? "mp4" : "webm"}`)}>↓</button>}
    </div>
  </article>;
}
