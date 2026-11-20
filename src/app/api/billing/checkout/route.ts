import { randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";
import { createClient } from "@/lib/supabase/server";
import { createSnapCheckout, getPremiumPriceIdr } from "@/lib/billing/midtrans";
import { premiumAvailable } from "@/lib/billing/availability";

export const runtime = "nodejs";

export async function POST() {
  if (!premiumAvailable) return NextResponse.json({ error: "Premium belum tersedia. Semua fitur studio saat ini bisa digunakan gratis." }, { status: 503 });
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  const email = typeof data?.claims?.email === "string" ? data.claims.email : "";
  if (error || !userId || !email) {
    return NextResponse.json({ error: "Masuk dengan akun ber-email sebelum membeli Premium." }, { status: 401 });
  }

  let amountIdr: number;
  try {
    amountIdr = getPremiumPriceIdr();
  } catch {
    return NextResponse.json({ error: "Harga Premium belum dikonfigurasi." }, { status: 503 });
  }

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "Billing server belum dikonfigurasi." }, { status: 503 });
  }

  const orderId = `LUMA-${userId.slice(0, 8)}-${randomUUID()}`;
  const { error: insertError } = await admin.from("payment_orders").insert({
    user_id: userId,
    order_id: orderId,
    plan_code: "premium_30d",
    amount_idr: amountIdr,
    status: "pending",
  });
  if (insertError) return NextResponse.json({ error: "Tidak dapat menyiapkan pesanan pembayaran." }, { status: 500 });

  try {
    const checkout = await createSnapCheckout(orderId, amountIdr, email);
    return NextResponse.json({ orderId, redirectUrl: checkout.redirectUrl });
  } catch {
    await admin.from("payment_orders").update({ status: "failure" }).eq("order_id", orderId);
    return NextResponse.json({ error: "Midtrans belum siap. Periksa konfigurasi Sandbox." }, { status: 502 });
  }
}
