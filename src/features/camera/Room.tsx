import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import { createClient } from "../../lib/supabase/client";
import { allLayouts, type Layout } from "../editor/layouts";
import { importPhoto } from "./media";
import type { Shot } from "./draft";

export default function Room({ layout, shots, insert, choose, locked }: {
  layout: Layout; shots: (Shot | null)[]; insert: (index: number, shot: Shot) => void;
  choose: (layout: Layout) => void; locked: boolean;
}) {
  const [room, setRoom] = useState("");
  const [status, setStatus] = useState("");
  const [inbox, setInbox] = useState<{ index: number; shot: Shot; layout: Layout }[]>([]);
  const [slot, setSlot] = useState<number>();
  const incoming = inbox[0];
  const destination = slot ?? incoming?.index;
  function dismiss() {
    setInbox(previous => previous.slice(1));
    setSlot(undefined);
    setStatus("");
  }
  const [connected, setConnected] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [disconnected, setDisconnected] = useState(false);
  const channel = useRef<ReturnType<ReturnType<typeof createClient>["channel"]> | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const token = location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1];
    if (token) dialog.current?.showModal();
  }, []);
  useEffect(() => {
    if (!room) return;
    let active = true;
    const client = createClient();
    const connection = client.channel("booth-" + room, { config: { broadcast: { ack: true } } });
    channel.current = connection;
    connection.on("broadcast", { event: "photo" }, async ({ payload }) => {
      const target = allLayouts.find(item => item.id === payload?.layout);
      if (!target || !Number.isInteger(payload.index) || !target.slots[payload.index] ||
        typeof payload.photo !== "string" || payload.photo.length > 900000 || !payload.photo.startsWith("data:image/jpeg;base64,")) return;
      try {
        const shot = await importPhoto(await (await fetch(payload.photo)).blob());
        if (active) {
          setInbox(previous => [...previous, { index: payload.index, shot, layout: target }].slice(-4));
          setStatus("Foto masuk. Periksa sebelum memasang.");
          void connection.send({ type: "broadcast", event: "received", payload: {} });
        }
      } catch { if (active) setStatus("Foto masuk tidak dapat dibuka."); }
    }).on("broadcast", { event: "received" }, () => setStatus("Foto diterima perangkat lain."))
      .subscribe(state => {
        if (!active) return;
        setConnected(state === "SUBSCRIBED");
        setDisconnected(state !== "SUBSCRIBED");
        setStatus(state === "SUBSCRIBED" ? "Terhubung. Buka tautan di kedua perangkat saat mengirim." : "Koneksi terputus. Coba masuk lagi.");
      });
    return () => { active = false; channel.current = null; void client.removeChannel(connection); };
  }, [room, attempt]);

  async function send(shot: Shot, index: number) {
    try {
      const small = await importPhoto(await (await fetch(shot.photo)).blob(), 800);
      if (small.photo.length > 900000) throw new Error();
      setStatus("Menunggu penerima. Kirim ulang jika teman baru bergabung.");
      const result = await channel.current?.send({ type: "broadcast", event: "photo", payload: { photo: small.photo, index, layout: layout.id } });
      if (result !== "ok") throw new Error();
    } catch { setStatus("Gagal mengirim. Periksa koneksi dan coba lagi."); }
  }
  return <>
    <button disabled={locked} onClick={() => dialog.current?.showModal()}>{incoming ? "Foto masuk" : connected ? "Ruang aktif" : "Foto bersama"}</button>
    <dialog ref={dialog}>
      <h2>Foto bersama</h2>
      <p>Siapa pun dengan tautan bisa menerima foto yang kamu kirim, termasuk area di luar potongan. Foto dikirim tanpa filter dan video. Kotak masuk menampung 4 foto terakhir.</p>
      {!room ? <button className="primary" onClick={() => {
        setStatus("Menghubungkan…");
        setDisconnected(false);
        setRoom(location.hash.match(/^#join=([a-f0-9-]{36})$/)?.[1] ?? crypto.randomUUID());
      }}>Masuk ruang</button> : <>
        <p role="status">{status}</p>
        {disconnected && <button onClick={() => {
          setStatus("Menghubungkan…");
          setDisconnected(false);
          setAttempt(n => n + 1);
        }}>Coba sambungkan lagi</button>}
        <button disabled={!connected} onClick={async () => {
          const link = location.origin + location.pathname + "#join=" + room;
          try { await navigator.clipboard.writeText(link); setStatus("Tautan disalin."); }
          catch { window.prompt("Salin tautan ruang", link); }
        }}>Salin undangan</button>
        {layout.slots.map((_, i) => {
          const shot = shots[i];
          return shot && <button key={i} disabled={!connected} onClick={() => void send(shot, i)}>Kirim foto {i + 1}</button>;
        })}
        {incoming && <div className="adjust">
          <Image alt="Foto dari teman" src={incoming.shot.photo} width={160} height={120} unoptimized style={{objectFit:"contain"}} />
          <label>Pasang di {incoming.layout.name}
            <select value={destination} onChange={event => setSlot(Number(event.target.value))}>
              {incoming.layout.slots.map((_, i) => <option key={i} value={i}>Slot {i + 1}{shots[i] ? " (ganti foto)" : ""}</option>)}
            </select>
          </label>
          <button disabled={locked} onClick={() => {
            choose(incoming.layout);
            insert(destination, incoming.shot);
            dismiss();
            dialog.current?.close();
          }}>Pasang foto</button>
          <button onClick={dismiss}>Tolak foto</button>
        </div>}
        <button onClick={() => { setRoom(""); setInbox([]); setSlot(undefined); setConnected(false); history.replaceState(null, "", location.pathname); }}>Keluar ruang</button>
      </>}
      <button onClick={() => dialog.current?.close()}>Kembali ke studio</button>
    </dialog>
  </>;
}
