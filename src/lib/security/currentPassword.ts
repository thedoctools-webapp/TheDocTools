// Confirms a signed-in user's current password without touching the session
// in use: the check runs on a separate, non-saved sign-in that is ended at
// once, so a two-factor verified session is not replaced.
import { createClient } from "@supabase/supabase-js";

export async function verifyCurrentPassword(email: string, password: string): Promise<boolean> {
  const probe = createClient(
    import.meta.env.VITE_SUPABASE_URL,
    import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
        storageKey: "doctools-password-check",
      },
    },
  );
  const { error } = await probe.auth.signInWithPassword({ email, password });
  if (error) return false;
  await probe.auth.signOut({ scope: "local" });
  return true;
}

/** True when the account can sign in with a password (not Google-only). */
export function hasPasswordSignIn(user: {
  app_metadata?: { provider?: string; providers?: string[] };
  identities?: { provider: string }[] | null;
} | null): boolean {
  if (!user) return false;
  if (user.identities?.some((i) => i.provider === "email")) return true;
  const providers = user.app_metadata?.providers ?? [];
  return providers.includes("email") || user.app_metadata?.provider === "email";
}
