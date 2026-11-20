import { redirect } from "next/navigation";
import Link from "next/link";
import { logout } from "@/app/login/actions";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import BillingActions from "./BillingActions";
import MemoryItem from "./MemoryItem";
import { MEMORY_BUCKET } from "@/features/camera/memory";
import "./account.css";

export default async function AccountPage({ searchParams }: { searchParams: Promise<{ halaman?: string }> }) {
  if (!hasSupabaseConfig()) redirect("/login?error=not-configured");
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  if (error || !data?.claims?.sub) redirect("/login");

  const email = typeof data.claims.email === "string" ? data.claims.email : "Akun Photobooth";
  const pageNumber = Number((await searchParams).halaman);
  const page = Number.isSafeInteger(pageNumber) && pageNumber > 0 && pageNumber <= 1000000 ? pageNumber : 1;
  const pageSize = 12;
  const memories = await supabase.storage.from(MEMORY_BUCKET).list(data.claims.sub, {
    limit: pageSize + 1, offset: (page - 1) * pageSize, sortBy: { column: "created_at", order: "desc" },
  });
  const { data: subscription } = await supabase
    .from("subscriptions")
    .select("status, current_period_end")
    .eq("user_id", data.claims.sub)
    .maybeSingle();
  const isPremium = subscription?.status === "active" && Date.parse(subscription.current_period_end) > new Date().getTime();
  const price = Number(process.env.PREMIUM_MONTHLY_PRICE_IDR);
  const priceIdr = Number.isSafeInteger(price) && price > 0 ? price : null;
  const billingConfigured = Boolean(process.env.SUPABASE_SECRET_KEY && process.env.MIDTRANS_SERVER_KEY);
  const expiry = subscription?.current_period_end
    ? new Intl.DateTimeFormat("id-ID", { dateStyle: "long" }).format(new Date(subscription.current_period_end))
    : null;
  return (
    <main className="account-page">
      <section className="account-card">
        <Link className="account-brand" href="/">lumabooth.</Link>
        <span className="account-kicker">AKUNMU</span>
        <h1>Akunmu</h1>
        <p className="account-email">{email}</p>
        <div className={`plan-status ${isPremium ? "premium" : "free"}`}><span>{isPremium ? "✦" : "◈"}</span><div><strong>{isPremium ? "Premium aktif" : "Paket Gratis"}</strong><small>{isPremium && expiry ? `Akses hingga ${expiry}` : "Semua fitur studio saat ini gratis."}</small></div></div>
        <BillingActions priceIdr={priceIdr} configured={billingConfigured} />
        <section className="account-memories" id="memori"><h2>Memori saya</h2>
          <p>Lembar foto dan Live Photo yang kamu simpan ke akun tetap tersedia sampai kamu menghapusnya.</p>
          {memories.error ? <p role="alert">Galeri belum bisa dimuat. <Link href={`/account?halaman=${page}`}>Coba lagi</Link></p>
            : memories.data.length === 0 ? <p>{page === 1 ? "Belum ada memori. Pilih Simpan ke akun setelah selesai memotret." : "Halaman ini kosong."}</p>
            : memories.data.slice(0, pageSize).map(item => item.created_at && <MemoryItem key={item.name} name={item.name} date={item.created_at} path={data.claims.sub + "/" + item.name} />)}
          <nav className="memory-tools" aria-label="Halaman memori">
            {page > 1 && <Link href={`/account?halaman=${page - 1}#memori`}>Sebelumnya</Link>}
            {(memories.data?.length ?? 0) > pageSize && <Link href={`/account?halaman=${page + 1}#memori`}>Berikutnya</Link>}
          </nav>
        </section>
        <form action={logout}><button className="account-logout" type="submit">Keluar dari akun <span>↗</span></button></form>
        <Link className="account-back" href="/">Kembali ke photobooth</Link>
      </section>
    </main>
  );
}
