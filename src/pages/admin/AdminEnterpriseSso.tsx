import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Building2, Copy, KeyRound, ShieldCheck, Trash2 } from "lucide-react";

interface ScimToken {
  id: string;
  name: string;
  token_prefix: string;
  scopes: string[];
  last_used_at: string | null;
  revoked_at: string | null;
  created_at: string;
}

export default function AdminEnterpriseSso() {
  const [tokens, setTokens] = useState<ScimToken[]>([]);
  const [newName, setNewName] = useState("Okta");
  const [issued, setIssued] = useState<string | null>(null);

  const load = async () => {
    const { data } = await supabase
      .from("scim_tokens")
      .select("id, name, token_prefix, scopes, last_used_at, revoked_at, created_at")
      .order("created_at", { ascending: false });
    setTokens((data ?? []) as unknown as ScimToken[]);
  };
  useEffect(() => { load(); }, []);

  const create = async () => {
    const raw = "scim_" + crypto.randomUUID().replace(/-/g, "") + crypto.randomUUID().replace(/-/g, "");
    const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(raw));
    const hash = Array.from(new Uint8Array(buf)).map((b) => b.toString(16).padStart(2, "0")).join("");
    const { data: userRes } = await supabase.auth.getUser();
    if (!userRes.user) return;

    // Resolve the caller's org — first membership, else first org they own.
    let orgId: string | null = null;
    const { data: mem } = await supabase.from("org_memberships").select("org_id").eq("user_id", userRes.user.id).limit(1).maybeSingle();
    orgId = (mem as any)?.org_id ?? null;
    if (!orgId) {
      const { data: org } = await supabase.from("orgs").select("id").limit(1).maybeSingle();
      orgId = (org as any)?.id ?? null;
    }
    if (!orgId) { toast.error("No org found for this account"); return; }

    const { error } = await supabase.from("scim_tokens").insert({
      org_id: orgId,
      created_by: userRes.user.id,
      name: newName || "SCIM token",
      token_hash: hash,
      token_prefix: raw.slice(0, 12),
    });
    if (error) { toast.error(error.message); return; }
    setIssued(raw);
    load();
  };

  const revoke = async (id: string) => {
    await supabase.from("scim_tokens").update({ revoked_at: new Date().toISOString() }).eq("id", id);
    load();
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "https://thedoctools.lovable.app";
  const scimBase = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/scim-v2`;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Enterprise SSO & SCIM | DocTools Admin</title>
        <meta name="description" content="Configure SAML single sign-on and SCIM 2.0 directory provisioning for DocTools." />
      </Helmet>
      <Header />
      <main className="flex-1 container mx-auto max-w-5xl px-4 py-12 space-y-6">
        <div>
          <h1 className="text-3xl font-bold mb-1">Enterprise SSO & directory sync</h1>
          <p className="text-muted-foreground">SAML 2.0 sign-in bridged to the DocTools OAuth issuer, plus SCIM 2.0 provisioning for Okta, Azure AD / Entra ID, and OneLogin.</p>
        </div>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><Building2 className="h-5 w-5" />SAML 2.0 SP</CardTitle>
            <CardDescription>
              DocTools acts as a SAML service provider. Assertions are exchanged for a Supabase session, which then completes any pending OAuth authorization on the standard consent screen.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-3 text-sm">
            <div><span className="font-semibold">ACS URL:</span> <code>{origin}/auth/v1/sso/saml/acs</code></div>
            <div><span className="font-semibold">Entity ID:</span> <code>{origin}</code></div>
            <p className="text-muted-foreground">
              Ask the DocTools team to activate SAML for your workspace domain; upload your IdP's metadata XML or paste the metadata URL. Users signing in via SAML land on the requested OAuth consent page seamlessly | no separate login required.
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2"><ShieldCheck className="h-5 w-5" />SCIM 2.0 provisioning</CardTitle>
            <CardDescription>Base URL your IdP calls: <code>{scimBase}</code></CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="flex items-end gap-2">
              <div className="flex-1">
                <Label>Token name</Label>
                <Input value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="Okta production" />
              </div>
              <Button onClick={create}><KeyRound className="mr-2 h-4 w-4" />Create token</Button>
            </div>

            {issued && (
              <div className="rounded-lg border border-primary/40 bg-primary/5 p-3 text-sm">
                <div className="font-semibold mb-1">Copy this token now | it will not be shown again.</div>
                <div className="flex items-center gap-2">
                  <code className="flex-1 break-all">{issued}</code>
                  <Button size="sm" variant="outline" onClick={() => { navigator.clipboard.writeText(issued); toast.success("Copied"); }}>
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>
            )}

            <ul className="divide-y">
              {tokens.length === 0 && <li className="py-3 text-sm text-muted-foreground">No SCIM tokens yet.</li>}
              {tokens.map((t) => (
                <li key={t.id} className="flex items-center justify-between py-2">
                  <div>
                    <div className="text-sm font-medium">{t.name}{t.revoked_at && <span className="ml-2 text-xs text-destructive">revoked</span>}</div>
                    <div className="text-xs text-muted-foreground">
                      {t.token_prefix}... • created {new Date(t.created_at).toLocaleDateString()}
                      {t.last_used_at && ` • last used ${new Date(t.last_used_at).toLocaleDateString()}`}
                    </div>
                  </div>
                  {!t.revoked_at && (
                    <Button size="sm" variant="ghost" onClick={() => revoke(t.id)}><Trash2 className="h-4 w-4" /></Button>
                  )}
                </li>
              ))}
            </ul>
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
