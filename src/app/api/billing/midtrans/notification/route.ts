import { createHash, timingSafeEqual } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { createAdminClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

type MidtransNotification = {
  order_id?: string;
  status_code?: string;
  gross_amount?: string;
  signature_key?: string;
  transaction_status?: string;
  fraud_status?: string;
  currency?: string;
  transaction_id?: string;
  settlement_time?: string;
  transaction_time?: string;
};

function isValidSignature(body: MidtransNotification, serverKey: string) {
  if (!body.order_id || !body.status_code || !body.gross_amount || !body.signature_key) return false;
  const expected = createHash("sha512")
    .update(`${body.order_id}${body.status_code}${body.gross_amount}${serverKey}`)
    .digest();
  const received = Buffer.from(body.signature_key, "hex");
  return received.length === expected.length && timingSafeEqual(received, expected);
}

export async function POST(request: NextRequest) {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  if (!serverKey) return NextResponse.json({ error: "Webhook belum dikonfigurasi." }, { status: 503 });

  let body: MidtransNotification;
  try {
    body = await request.json() as MidtransNotification;
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }
  if (!isValidSignature(body, serverKey)) return NextResponse.json({ error: "Signature tidak valid." }, { status: 401 });

  let admin;
  try {
    admin = createAdminClient();
  } catch {
    return NextResponse.json({ error: "Webhook server belum dikonfigurasi." }, { status: 503 });
  }

  const { data: order, error: lookupError } = await admin
    .from("payment_orders")
    .select("id, order_id, amount_idr, status")
    .eq("order_id", body.order_id!)
    .maybeSingle();
  if (lookupError) return NextResponse.json({ error: "Tidak dapat memeriksa pesanan." }, { status: 500 });
  if (!order) return NextResponse.json({ error: "Pesanan tidak ditemukan." }, { status: 404 });

  const receivedAmount = Number(body.gross_amount);
  if (!Number.isSafeInteger(receivedAmount) || receivedAmount !== order.amount_idr || (body.currency && body.currency !== "IDR")) {
    return NextResponse.json({ error: "Nominal notifikasi tidak cocok." }, { status: 400 });
  }

  if (order.status === "settlement" || order.status === "capture") {
    return NextResponse.json({ received: true, duplicate: true });
  }

  const transactionStatus = body.transaction_status ?? "pending";
  const paid = body.status_code === "200"
    && (transactionStatus === "settlement" || (transactionStatus === "capture" && (!body.fraud_status || body.fraud_status.toLowerCase() === "accept")));

  if (paid) {
    const paidAtText = body.settlement_time ?? body.transaction_time;
    const normalizedDate = paidAtText && /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(paidAtText)
      ? `${paidAtText.replace(" ", "T")}+07:00`
      : paidAtText;
    const parsedDate = normalizedDate ? new Date(normalizedDate) : new Date();
    const paidAt = Number.isNaN(parsedDate.getTime()) ? new Date().toISOString() : parsedDate.toISOString();
    const { error: rpcError } = await admin.rpc("apply_midtrans_payment", {
      p_order_id: order.order_id,
      p_status: transactionStatus,
      p_provider_transaction_id: body.transaction_id ?? null,
      p_paid_at: paidAt,
    });
    if (rpcError) return NextResponse.json({ error: "Status pembayaran belum dapat diproses." }, { status: 500 });
    return NextResponse.json({ received: true });
  }

  if (order.status === "pending") {
    const storedStatus = (transactionStatus === "settlement" || transactionStatus === "capture")
      ? "pending"
      : transactionStatus;
    const { error: updateError } = await admin
      .from("payment_orders")
      .update({ status: storedStatus, provider_transaction_id: body.transaction_id ?? null })
      .eq("id", order.id)
      .eq("status", "pending");
    if (updateError) return NextResponse.json({ error: "Status pembayaran belum dapat diperbarui." }, { status: 500 });
  }
  return NextResponse.json({ received: true });
}
