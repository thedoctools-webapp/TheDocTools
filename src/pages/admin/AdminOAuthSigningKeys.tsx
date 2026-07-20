// Wave AW: admin console for OIDC id_token signing keys.
// Lists active + retired keys and lets admins rotate to a fresh ES256 key.
import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { KeyRound, RefreshCw } from "lucide-react";

type Key = {
  id: string;
  kid: string;
  alg: string;
  status: "active" | "retired" | "pending";
  activated_at: string;
  retired_at: string | null;
};

export default function AdminOAuthSigningKeys() {
  const [keys, setKeys] = useState<Key[]>([]);
  const [loading, setLoading] = useState(true);
  const [rotating, setRotating] = useState(false);

  const load = async () => {
    setLoading(true);
    const { data, error } = await supabase.from("oauth_signing_keys")
      .select("id, kid, alg, status, activated_at, retired_at")
      .order("activated_at", { ascending: false });
    if (error) toast.error(error.message);
    setKeys((data ?? []) as Key[]);
    setLoading(false);
  };

  useEffect(() => { load(); }, []);

  const rotate = async () => {
    if (!confirm("Generate a new ES256 signing key and retire the current one? Tokens signed by the current key stay valid for 24h.")) return;
    setRotating(true);
    const { data, error } = await supabase.functions.invoke("oauth-jwks-rotate", { body: {} });
    setRotating(false);
    if (error) return toast.error(error.message);
    if ((data as any)?.error) return toast.error((data as any).error);
    toast.success(`New key active: ${(data as any).kid?.slice(0, 12)}…`);
    load();
  };

  const active = keys.find((k) => k.status === "active");

  return (
    <div className="min-h-screen bg-background">
      <SEOHead title="OAuth Signing Keys | Admin" description="Manage OIDC id_token signing keys." />
      <Header />
      <main className="container mx-auto px-4 py-8 max-w-5xl">
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <KeyRound className="h-7 w-7 text-primary" /> OAuth Signing Keys
            </h1>
            <p className="text-muted-foreground mt-1">
              ES256/RS256 keys that sign OIDC id_tokens. Public keys are served at <code>/functions/v1/oauth-jwks</code>.
            </p>
          </div>
          <Button onClick={rotate} disabled={rotating}>
            <RefreshCw className={`h-4 w-4 mr-2 ${rotating ? "animate-spin" : ""}`} />
            Rotate keys
          </Button>
        </div>

        <Card className="mb-6">
          <CardHeader>
            <CardTitle>Active key</CardTitle>
            <CardDescription>Currently used to sign new id_tokens.</CardDescription>
          </CardHeader>
          <CardContent>
            {active ? (
              <div className="space-y-1 text-sm">
                <div><span className="text-muted-foreground">kid:</span> <code className="font-mono">{active.kid}</code></div>
                <div><span className="text-muted-foreground">alg:</span> {active.alg}</div>
                <div><span className="text-muted-foreground">activated:</span> {new Date(active.activated_at).toLocaleString()}</div>
              </div>
            ) : (
              <p className="text-sm text-muted-foreground">
                No active signing key. id_tokens fall back to HS256. Click "Rotate keys" to bootstrap.
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle>All keys</CardTitle>
            <CardDescription>Retired keys continue to verify existing tokens for their grace window.</CardDescription>
          </CardHeader>
          <CardContent>
            {loading ? (
              <p className="text-sm text-muted-foreground">Loading…</p>
            ) : keys.length === 0 ? (
              <p className="text-sm text-muted-foreground">No keys configured yet.</p>
            ) : (
              <div className="divide-y divide-border">
                {keys.map((k) => (
                  <div key={k.id} className="py-3 flex items-center justify-between gap-4">
                    <div className="min-w-0">
                      <div className="font-mono text-xs truncate">{k.kid}</div>
                      <div className="text-xs text-muted-foreground">
                        {k.alg} · activated {new Date(k.activated_at).toLocaleDateString()}
                        {k.retired_at ? ` · retired ${new Date(k.retired_at).toLocaleDateString()}` : ""}
                      </div>
                    </div>
                    <Badge variant={k.status === "active" ? "default" : "secondary"}>{k.status}</Badge>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
}
