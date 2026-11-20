import { redirect } from "next/navigation";
import Link from "next/link";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";
import { login, signInWithGoogle, signup } from "./actions";
import "./login.css";

const errors: Record<string, string> = {
  "not-configured": "Layanan akun belum tersedia. Kamu tetap bisa menggunakan studio tanpa masuk.",
  "missing-fields": "Masukkan email dan password terlebih dahulu.",
  "invalid-credentials": "Email atau password tidak cocok.",
  "invalid-signup": "Masukkan email yang valid dan password minimal 8 karakter.",
  "signup-failed": "Pendaftaran gagal. Periksa email atau coba lagi beberapa saat.",
  "oauth-failed": "Google login gagal dimulai. Coba lagi.",
  "google-not-configured": "Masuk dengan Google belum tersedia. Gunakan email atau lanjutkan tanpa akun.",
  "callback-failed": "Tautan masuk tidak valid atau sudah kedaluwarsa. Mulai lagi.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<{ error?: string; message?: string }> }) {
  const params = await searchParams;
  const configured = hasSupabaseConfig();
  const googleEnabled = configured && process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED === "true";
  if (configured) {
    const supabase = await createClient();
    const { data } = await supabase.auth.getClaims();
    if (data?.claims?.sub) redirect("/account");
  }

  return (
    <main className="login-page">
      <section className="login-aside">
        <Link className="login-brand" href="/">luma<span>booth.</span></Link>
        <div className="login-aside-copy"><span className="eyebrow">LUMA BOOTH</span><h1>Satu sesi.<br />Banyak cerita.</h1><p>Kamera, filter, dan layout bisa digunakan tanpa akun. Masuk untuk melihat status akunmu.</p></div>
        <span className="login-aside-foot">Simpan foto dan Live Photo di akun gratis, lalu buka dari perangkat lain.</span>
      </section>
      <section className="login-main">
        <Link className="login-mobile-brand" href="/">lumabooth.</Link>
        <div className="login-card">
          <span className="eyebrow">AKUN LUMA BOOTH</span>
          <h2>Masuk atau daftar</h2>
          <p className="login-lead">Masuk ke akunmu, atau kembali ke studio untuk langsung mengambil foto.</p>
          {params.error && <p className="login-message error" role="alert">{errors[params.error] ?? "Ada kendala. Coba lagi."}</p>}
          {params.message === "check-email" && <p className="login-message success" role="status">Cek inbox email untuk mengonfirmasi pendaftaran sebelum masuk.</p>}
          {!configured && <p className="login-message info" role="status">Layanan akun belum tersedia. Studio foto tetap bisa digunakan tanpa masuk.</p>}
          <form className="auth-form" action={login}>
            <label htmlFor="email">Email</label>
            <input id="email" name="email" type="email" autoComplete="email" placeholder="nama@email.com" required disabled={!configured} />
            <label htmlFor="password">Password</label>
            <input id="password" name="password" type="password" autoComplete="current-password" placeholder="Password" required disabled={!configured} />
            <button className="auth-primary" type="submit" disabled={!configured}>Masuk dengan email <span>→</span></button>
            <button className="auth-secondary" type="submit" formAction={signup} disabled={!configured}>Buat akun baru</button>
          </form>
          <div className="auth-divider"><span />atau<span /></div>
          <form action={signInWithGoogle}><button className="auth-google" type="submit" disabled={!googleEnabled}><b>G</b> {googleEnabled ? "Lanjutkan dengan Google" : "Google login segera hadir"}</button></form>
          <p className="login-terms">Setelah memotret, pilih Simpan ke akun untuk menyimpan memori tanpa batas waktu.</p>
          <Link className="login-back" href="/">← Kembali ke studio</Link>
        </div>
      </section>
    </main>
  );
}
