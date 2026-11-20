"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { hasSupabaseConfig } from "@/lib/supabase/config";
import { createClient } from "@/lib/supabase/server";

function emailField(formData: FormData, name: string) {
  const value = formData.get(name);
  return typeof value === "string" ? value.trim() : "";
}

function passwordField(formData: FormData) {
  const value = formData.get("password");
  return typeof value === "string" ? value : "";
}

async function callbackUrl() {
  const requestHeaders = await headers();
  const origin = requestHeaders.get("origin") ?? process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000";
  return new URL("/auth/callback?next=%2Faccount", origin).toString();
}

export async function login(formData: FormData) {
  if (!hasSupabaseConfig()) redirect("/login?error=not-configured");
  const email = emailField(formData, "email");
  const password = passwordField(formData);
  if (!email || !password) redirect("/login?error=missing-fields");

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) redirect("/login?error=invalid-credentials");
  redirect("/account");
}

export async function signup(formData: FormData) {
  if (!hasSupabaseConfig()) redirect("/login?error=not-configured");
  const email = emailField(formData, "email");
  const password = passwordField(formData);
  if (!email || password.length < 8) redirect("/login?error=invalid-signup");

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: await callbackUrl() },
  });
  if (error) redirect("/login?error=signup-failed");
  if (data.session) redirect("/account");
  redirect("/login?message=check-email");
}

export async function signInWithGoogle() {
  if (!hasSupabaseConfig()) redirect("/login?error=not-configured");
  if (process.env.NEXT_PUBLIC_AUTH_GOOGLE_ENABLED !== "true") {
    redirect("/login?error=google-not-configured");
  }
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: await callbackUrl() },
  });
  if (error || !data.url) redirect("/login?error=oauth-failed");
  redirect(data.url);
}

export async function logout() {
  if (hasSupabaseConfig()) {
    const supabase = await createClient();
    await supabase.auth.signOut();
  }
  redirect("/");
}
