import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { toast } from "sonner";
import { KeyRound, Trash2, Fingerprint } from "lucide-react";
import {
  startRegistration,
  startAuthentication,
} from "@simplewebauthn/browser";

interface Passkey {
  id: string;
  device_name: string | null;
  created_at: string;
  last_used_at: string | null;
}

export function PasskeysCard() {
  const [items, setItems] = useState<Passkey[]>([]);
  const [busy, setBusy] = useState(false);

  const load = async () => {
    const { data } = await supabase
      .from("webauthn_credentials")
      .select("id, device_name, created_at, last_used_at")
      .order("created_at", { ascending: false });
    setItems((data ?? []) as Passkey[]);
  };
  useEffect(() => { load(); }, []);

  const register = async () => {
    setBusy(true);
    try {
      const { data: opts, error } = await supabase.functions.invoke("webauthn-register-options");
      if (error) throw error;
      const attestation = await startRegistration({ optionsJSON: opts });
      const { error: vErr } = await supabase.functions.invoke("webauthn-register-verify", {
        body: { attestation, deviceName: navigator.userAgent.split(")")[0].split("(")[1] ?? "Passkey" },
      });
      if (vErr) throw vErr;
      toast.success("Passkey added");
      load();
    } catch (e: any) {
      toast.error(e?.message ?? "Passkey registration failed");
    } finally { setBusy(false); }
  };

  const remove = async (id: string) => {
    await supabase.from("webauthn_credentials").delete().eq("id", id);
    toast.success("Passkey removed");
    load();
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2"><Fingerprint className="h-5 w-5" />Passkeys</CardTitle>
        <CardDescription>
          Sign in without a password using Face ID, Touch ID, Windows Hello, or a security key. Passkeys are also offered on the consent screen when connecting external apps.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        <Button onClick={register} disabled={busy}>
          <KeyRound className="mr-2 h-4 w-4" />
          {busy ? "Waiting for authenticator..." : "Add a passkey"}
        </Button>

        <ul className="divide-y">
          {items.length === 0 && (
            <li className="text-sm text-muted-foreground py-3">No passkeys yet.</li>
          )}
          {items.map((p) => (
            <li key={p.id} className="flex items-center justify-between py-2">
              <div>
                <div className="text-sm font-medium">{p.device_name ?? "Passkey"}</div>
                <div className="text-xs text-muted-foreground">
                  Added {new Date(p.created_at).toLocaleDateString()}
                  {p.last_used_at && ` • last used ${new Date(p.last_used_at).toLocaleDateString()}`}
                </div>
              </div>
              <Button size="sm" variant="ghost" onClick={() => remove(p.id)}>
                <Trash2 className="h-4 w-4" />
              </Button>
            </li>
          ))}
        </ul>
      </CardContent>
    </Card>
  );
}

export async function tryPasskeySignIn(email?: string): Promise<string | null> {
  const { data: opts, error } = await supabase.functions.invoke("webauthn-auth-options", {
    body: { email },
  });
  if (error) throw error;
  const assertion = await startAuthentication({ optionsJSON: opts });
  const { data, error: vErr } = await supabase.functions.invoke("webauthn-auth-verify", {
    body: { assertion },
  });
  if (vErr) throw vErr;
  return (data as any)?.action_link ?? null;
}
