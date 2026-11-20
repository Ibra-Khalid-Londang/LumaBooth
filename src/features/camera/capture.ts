export class CaptureControl {
  paused = false;
  canceled = false;
  recorder: MediaRecorder | null = null;
  pause() {
    this.paused = true;
    if (this.recorder?.state === "recording") this.recorder.pause();
  }
  resume() {
    this.paused = false;
    if (this.recorder?.state === "paused") this.recorder.resume();
  }
  cancel() { this.canceled = true; }
  async wait(duration: number, onTick?: (remaining: number, milliseconds: number) => void) {
    let remaining = duration;
    let previous = performance.now();
    do {
      if (this.canceled) throw new DOMException("Sesi dihentikan", "AbortError");
      const now = performance.now();
      if (!this.paused) remaining -= now - previous;
      previous = now;
      onTick?.(Math.max(0, Math.ceil(remaining / 1000)), Math.max(0, remaining));
      if (!this.paused && remaining <= 0) return;
      await new Promise(resolve => setTimeout(resolve, 40));
    } while (true);
  }
}

function cameraCanvas(video: HTMLVideoElement, correctMirror: boolean) {
  if (video.readyState < 2 || !video.videoWidth) throw new Error("Kamera belum siap. Coba aktifkan kembali.");
  const canvas = document.createElement("canvas");
  const scale = Math.min(1, 1280 / video.videoWidth);
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Browser tidak mendukung Canvas.");
  if (correctMirror) context.setTransform(-1, 0, 0, 1, canvas.width, 0);
  const draw = () => context.drawImage(video, 0, 0, canvas.width, canvas.height);
  draw();
  return { canvas, draw };
}

export function snapshot(video: HTMLVideoElement, correctMirror = false): string {
  const { canvas } = cameraCanvas(video, correctMirror);
  return canvas.toDataURL("image/jpeg", .92);
}

export async function recordCameraMoment(video: HTMLVideoElement, stream: MediaStream, correctMirror: boolean, control: CaptureControl, onTick: (remaining: number) => void) {
  if (!correctMirror) return recordMoment(stream, control, onTick);
  const { canvas, draw } = cameraCanvas(video, true);
  if (!canvas.captureStream) throw new Error("Browser ini belum bisa mengoreksi video. Nonaktifkan Live Photo untuk memotret dengan koreksi kamera.");
  const corrected = canvas.captureStream(24);
  const interval = setInterval(draw, 1000 / 24);
  try {
    return await recordMoment(corrected, control, onTick);
  } finally {
    clearInterval(interval);
    corrected.getTracks().forEach(track => track.stop());
  }
}

export function supportsRecording() {
  return typeof MediaRecorder !== "undefined";
}

export async function recordMoment(stream: MediaStream, control: CaptureControl, onTick?: (remaining: number) => void): Promise<Blob | null> {
  if (!supportsRecording()) { await control.wait(0); return null; }
  const mimeType = ["video/webm;codecs=vp8", "video/webm", "video/mp4"].find(type => MediaRecorder.isTypeSupported(type));
  const recorder = new MediaRecorder(stream, mimeType ? { mimeType, videoBitsPerSecond: 1500000 } : undefined);
  control.recorder = recorder;
  const chunks: Blob[] = [];
  let failure: Error | null = null;
  recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  recorder.onerror = () => { failure = new Error("Rekaman Live Photo gagal. Coba nonaktifkan Live Photo."); };
  let finish!: () => void;
  const stopped = new Promise<void>(resolve => { finish = resolve; recorder.onstop = resolve as () => void; });
  recorder.start(100);
  if (control.paused) recorder.pause();
  try { await control.wait(1400, onTick); }
  finally {
    if (recorder.state !== "inactive") recorder.stop();
    const timeout = setTimeout(finish, 2000);
    await stopped;
    clearTimeout(timeout);
    control.recorder = null;
  }
  if (control.canceled) throw new DOMException("Sesi dihentikan", "AbortError");
  if (failure) throw failure;
  return chunks.length ? new Blob(chunks, { type: recorder.mimeType || chunks[0].type }) : null;
}
