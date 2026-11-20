type SnapResponse = { token?: string; redirect_url?: string; error_messages?: string[] };

function getMidtransConfig() {
  const serverKey = process.env.MIDTRANS_SERVER_KEY;
  const environment = process.env.MIDTRANS_ENV ?? "sandbox";
  if (!serverKey) throw new Error("MIDTRANS_SERVER_KEY belum diatur.");
  if (environment !== "sandbox" && environment !== "production") throw new Error("MIDTRANS_ENV harus sandbox atau production.");
  return {
    serverKey,
    endpoint: environment === "production"
      ? "https://app.midtrans.com/snap/v1/transactions"
      : "https://app.sandbox.midtrans.com/snap/v1/transactions",
  };
}

export function getPremiumPriceIdr() {
  const price = Number(process.env.PREMIUM_MONTHLY_PRICE_IDR);
  if (!Number.isSafeInteger(price) || price <= 0) throw new Error("PREMIUM_MONTHLY_PRICE_IDR harus berupa integer positif.");
  return price;
}

export async function createSnapCheckout(orderId: string, amountIdr: number, email: string) {
  const { serverKey, endpoint } = getMidtransConfig();
  const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  const authorization = Buffer.from(`${serverKey}:`).toString("base64");
  const response = await fetch(endpoint, {
    method: "POST",
    headers: {
      Accept: "application/json",
      "Content-Type": "application/json",
      Authorization: `Basic ${authorization}`,
    },
    body: JSON.stringify({
      transaction_details: { order_id: orderId, gross_amount: amountIdr },
      item_details: [{ id: "premium_30d", price: amountIdr, quantity: 1, name: "Luma Booth Premium — 30 hari" }],
      customer_details: { email },
      callbacks: { finish: `${siteUrl}/account?billing=return` },
    }),
    cache: "no-store",
  });

  const result = await response.json() as SnapResponse;
  if (!response.ok || !result.redirect_url) {
    throw new Error("Midtrans tidak dapat membuat sesi pembayaran.");
  }
  return { redirectUrl: result.redirect_url, token: result.token ?? null };
}
