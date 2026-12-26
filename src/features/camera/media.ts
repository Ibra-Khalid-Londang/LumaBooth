import { paintSheet, type ExportOptions } from "../editor/canvas";
import type { Shot } from "./draft";
import { downloadFile } from "./FramePreview";
import { CaptureControl, recordMoment } from "./capture";

export function filename(label: string, extension: string) {
  return "luma-" + label + "-" + new Date().toISOString().replace(/[:.]/g, "-") + "." + extension;
}

export async function importPhoto(file: Blob, limit = 1600): Promise<Shot> {
  const source = await createImageBitmap(file);
  try {
    const canvas = document.createElement("canvas");
    const ratio = Math.min(1, limit / Math.max(source.width, source.height));
    canvas.width = Math.max(1, Math.round(source.width * ratio));
    canvas.height = Math.max(1, Math.round(source.height * ratio));
    canvas.getContext("2d")!.drawImage(source, 0, 0, canvas.width, canvas.height);
    return { photo: canvas.toDataURL("image/jpeg", .9), clip: null };
  } finally {
    source.close();
  }
}

function saveBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob);
  downloadFile(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export async function downloadBundle(shots: Shot[], preview: string) {
  const { zipSync } = await import("fflate");
  const files: Record<string, Uint8Array> = {};
  const bytes = async (url: string) => new Uint8Array(await (await fetch(url)).arrayBuffer());
  files["hasil.jpg"] = await bytes(preview);
  for (const [i, shot] of shots.entries()) {
    files["foto-" + (i + 1) + ".jpg"] = await bytes(shot.photo);
    if (shot.clip) files["live-" + (i + 1) + (shot.clip.type.includes("mp4") ? ".mp4" : ".webm")] = new Uint8Array(await shot.clip.arrayBuffer());
  }
  saveBlob(new Blob([new Uint8Array(zipSync(files, { level: 0 }))], { type: "application/zip" }), filename("semua", "zip"));
}

export async function liveStrip(shots: Shot[], options: ExportOptions) {
  const urls: string[] = [];
  const videos: HTMLVideoElement[] = [];
  const canvas = document.createElement("canvas");
  let stream: MediaStream | undefined;
  let frame = 0;
  const control = new CaptureControl();
  try {
    const sources = await Promise.all(shots.map(async shot => {
      if (!shot.clip) {
        const still = new Image();
        still.src = shot.photo;
        await still.decode();
        return still;
      }
      const video = document.createElement("video");
      videos.push(video);
      video.muted = video.loop = video.playsInline = true;
      video.src = URL.createObjectURL(shot.clip);
      urls.push(video.src);
      await video.play();
      return video;
    }));
    const render = () => paintSheet(canvas, sources, options, false, 1280);
    await render();
    stream = canvas.captureStream(24);
    const draw = async () => {
      try {
        await render();
        if (stream) frame = requestAnimationFrame(draw);
      } catch { control.cancel(); }
    };
    frame = requestAnimationFrame(draw);
    const movie = await recordMoment(stream, control);
    if (!movie) throw new Error("Video kosong");
    saveBlob(movie, filename("live-strip", movie.type.includes("mp4") ? "mp4" : "webm"));
  } finally {
    cancelAnimationFrame(frame);
    stream?.getTracks().forEach(track => track.stop());
    stream = undefined;
    videos.forEach(video => video.pause());
    urls.forEach(url => URL.revokeObjectURL(url));
  }
}
