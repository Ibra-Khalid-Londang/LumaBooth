"use client";

import { useState } from "react";
import { premiumAvailable } from "@/lib/billing/availability";

export default function BillingActions({ priceIdr, configured }: { priceIdr: number | null; configured: boolean }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const startCheckout = async () => {
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/billing/checkout", { method: "POST" });
      const result = await response.json() as { redirectUrl?: string; error?: string };
      if (!response.ok || !result.redirectUrl) throw new Error(result.error ?? "Checkout gagal dimulai.");
      window.location.assign(result.redirectUrl);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Checkout gagal dimulai.");
      setLoading(false);
    }
  };

  if (!premiumAvailable) return <p className="billing-caption">Premium belum tersedia untuk dibeli. Layout, filter, JPG, dan Live Photo di studio saat ini gratis.</p>;

  return (
    <div className="billing-actions">
      <button className="billing-button" type="button" onClick={startCheckout} disabled={!priceIdr || !configured || loading}>
        {loading ? "Menyiapkan pembayaran…" : !priceIdr ? "Harga Premium belum diatur" : !configured ? "Pembayaran belum dikonfigurasi" : `Premium 30 hari · ${new Intl.NumberFormat("id-ID", { style: "currency", currency: "IDR", maximumFractionDigits: 0 }).format(priceIdr)}`}
        {!loading && priceIdr && configured && <span>→</span>}
      </button>
      <p className="billing-caption">Pembayaran satu kali. Perpanjangan dilakukan manual.</p>
      {error && <p className="billing-error" role="alert">{error}</p>}
    </div>
  );
}
