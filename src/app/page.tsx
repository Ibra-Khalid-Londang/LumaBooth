import Photobooth from "@/features/camera/Photobooth";
import { createClient } from "@/lib/supabase/server";
import { hasSupabaseConfig } from "@/lib/supabase/config";

export default async function Home() {
  const auth = hasSupabaseConfig() ? (await createClient()).auth : null;
  const claims = (await auth?.getClaims())?.data?.claims;
  return <Photobooth owner={claims && !claims.is_anonymous ? claims.sub : null} />;
}
