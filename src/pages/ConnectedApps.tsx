import { useEffect, useState, useCallback } from "react";
import { Helmet } from "react-helmet-async";
import { Link } from "react-router-dom";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { useToast } from "@/hooks/use-toast";
import { Loader2, ShieldCheck, XCircle } from "lucide-react";

type OAuthApp = {
  id: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  logo_url: string | null;
};

type Grant = {
  id: string;
  app_id: string;
  scopes: string[];
  revoked_at: string | null;
  created_at: string;
  updated_at: string;
  oauth_apps: OAuthApp | null;
};

type TokenRow = {
  id: string;
  app_id: string;
  scopes: string[];
  expires_at: string;
  revoked_at: string | null;
  created_at: string;
  last_used_at: string | null;
};

function scopeLabel(scope: string) {
  switch (scope) {
    case "openid": return "Sign you in";
    case "email": return "Read your email address";
    case "profile": return "Read your basic profile";
    default: return scope;
  }
}

const ConnectedApps = () => {
  const { user } = useAuth();
  const { toast } = useToast();
  const [loading, setLoading] = useState(true);
  const [grants, setGrants] = useState<Grant[]>([]);
  const [tokens, setTokens] = useState<TokenRow[]>([]);
  const [busy, setBusy] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!user) return;
    setLoading(true);
    const [g, t] = await Promise.all([
      supabase
        .from("oauth_grants")
        .select("id, app_id, scopes, revoked_at, created_at, updated_at, oauth_apps(id, name, description, homepage_url, logo_url)")
        .eq("user_id", user.id)
        .order("updated_at", { ascending: false }),
      supabase
        .from("oauth_access_tokens")
        .select("id, app_id, scopes, expires_at, revoked_at, created_at, last_used_at")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(50),
    ]);
    if (!g.error && g.data) setGrants(g.data as unknown as Grant[]);
    if (!t.error && t.data) setTokens(t.data as TokenRow[]);
    setLoading(false);
  }, [user]);

  useEffect(() => { load(); }, [load]);

  async function revokeGrant(grantId: string, appId: string) {
    setBusy(grantId);
    try {
      const now = new Date().toISOString();
      const [gRes, tRes] = await Promise.all([
        supabase.from("oauth_grants").update({ revoked_at: now }).eq("id", grantId),
        supabase.from("oauth_access_tokens")
          .update({ revoked_at: now })
          .eq("app_id", appId)
          .eq("user_id", user!.id)
          .is("revoked_at", null),
      ]);
      if (gRes.error) throw gRes.error;
      if (tRes.error) throw tRes.error;
      toast({ title: "Access revoked", description: "The app can no longer act on your behalf." });
      await load();
    } catch (e: any) {
      toast({ title: "Revoke failed", description: e?.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  async function revokeToken(tokenId: string) {
    setBusy(tokenId);
    try {
      const { error } = await supabase
        .from("oauth_access_tokens")
        .update({ revoked_at: new Date().toISOString() })
        .eq("id", tokenId);
      if (error) throw error;
      toast({ title: "Token revoked" });
      await load();
    } catch (e: any) {
      toast({ title: "Revoke failed", description: e?.message, variant: "destructive" });
    } finally {
      setBusy(null);
    }
  }

  const activeGrants = grants.filter((g) => !g.revoked_at);
  const revokedGrants = grants.filter((g) => g.revoked_at);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Connected apps | DocTools</title>
        <meta name="description" content="Manage third-party apps connected to your DocTools account. Review scopes and revoke access." />
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1 container mx-auto px-4 py-8 max-w-4xl">
        <div className="mb-8">
          <h1 className="text-3xl font-bold tracking-tight">Connected apps</h1>
          <p className="text-muted-foreground mt-2">
            Third-party apps you've authorized to access your DocTools account. Revoke any you no longer use.
          </p>
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-16">
            <Loader2 className="h-6 w-6 animate-spin text-muted-foreground" />
          </div>
        ) : (
          <div className="space-y-8">
            <section>
              <h2 className="text-xl font-semibold mb-4">Authorized apps ({activeGrants.length})</h2>
              {activeGrants.length === 0 ? (
                <Card>
                  <CardContent className="py-10 text-center text-muted-foreground">
                    <ShieldCheck className="h-8 w-8 mx-auto mb-3 opacity-60" />
                    You haven't connected any third-party apps yet.
                  </CardContent>
                </Card>
              ) : (
                <div className="space-y-4">
                  {activeGrants.map((grant) => {
                    const app = grant.oauth_apps;
                    const appTokens = tokens.filter(
                      (t) => t.app_id === grant.app_id && !t.revoked_at && new Date(t.expires_at) > new Date(),
                    );
                    return (
                      <Card key={grant.id}>
                        <CardHeader>
                          <div className="flex items-start justify-between gap-4">
                            <div className="flex items-start gap-3 min-w-0">
                              {app?.logo_url ? (
                                <img src={app.logo_url} alt="" className="h-10 w-10 rounded object-cover" />
                              ) : (
                                <div className="h-10 w-10 rounded bg-muted flex items-center justify-center text-sm font-semibold">
                                  {(app?.name ?? "?").slice(0, 1).toUpperCase()}
                                </div>
                              )}
                              <div className="min-w-0">
                                <CardTitle className="text-base truncate">{app?.name ?? "Unknown app"}</CardTitle>
                                {app?.description && (
                                  <CardDescription className="line-clamp-2">{app.description}</CardDescription>
                                )}
                                {app?.homepage_url && (
                                  <a
                                    href={app.homepage_url}
                                    target="_blank"
                                    rel="noreferrer noopener"
                                    className="text-xs text-primary hover:underline"
                                  >
                                    {app.homepage_url}
                                  </a>
                                )}
                              </div>
                            </div>
                            <Button
                              variant="outline"
                              size="sm"
                              disabled={busy === grant.id}
                              onClick={() => revokeGrant(grant.id, grant.app_id)}
                            >
                              {busy === grant.id ? <Loader2 className="h-3 w-3 animate-spin" /> : "Revoke access"}
                            </Button>
                          </div>
                        </CardHeader>
                        <CardContent className="space-y-3">
                          <div>
                            <div className="text-xs font-medium text-muted-foreground mb-2">Permissions granted</div>
                            <ul className="text-sm space-y-1">
                              {grant.scopes.map((s) => (
                                <li key={s} className="flex items-center gap-2">
                                  <span className="h-1.5 w-1.5 rounded-full bg-primary" />
                                  {scopeLabel(s)}
                                </li>
                              ))}
                            </ul>
                          </div>
                          <Separator />
                          <div className="flex items-center justify-between text-xs text-muted-foreground">
                            <span>Connected {new Date(grant.created_at).toLocaleDateString()}</span>
                            <span>
                              {appTokens.length} active {appTokens.length === 1 ? "token" : "tokens"}
                            </span>
                          </div>
                          {appTokens.length > 0 && (
                            <div className="pt-2 space-y-2">
                              {appTokens.map((tok) => (
                                <div
                                  key={tok.id}
                                  className="flex items-center justify-between rounded-md border px-3 py-2 text-xs"
                                >
                                  <div className="min-w-0">
                                    <div className="font-mono truncate">Token issued {new Date(tok.created_at).toLocaleString()}</div>
                                    <div className="text-muted-foreground">
                                      Expires {new Date(tok.expires_at).toLocaleString()}
                                      {tok.last_used_at && ` | last used ${new Date(tok.last_used_at).toLocaleDateString()}`}
                                    </div>
                                  </div>
                                  <Button
                                    variant="ghost"
                                    size="sm"
                                    disabled={busy === tok.id}
                                    onClick={() => revokeToken(tok.id)}
                                  >
                                    {busy === tok.id ? <Loader2 className="h-3 w-3 animate-spin" /> : <XCircle className="h-3 w-3" />}
                                  </Button>
                                </div>
                              ))}
                            </div>
                          )}
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </section>

            {revokedGrants.length > 0 && (
              <section>
                <h2 className="text-xl font-semibold mb-4">Previously revoked ({revokedGrants.length})</h2>
                <div className="space-y-2">
                  {revokedGrants.map((grant) => (
                    <div
                      key={grant.id}
                      className="flex items-center justify-between rounded-md border px-4 py-3 text-sm"
                    >
                      <div>
                        <div className="font-medium">{grant.oauth_apps?.name ?? "Unknown app"}</div>
                        <div className="text-xs text-muted-foreground">
                          Revoked {grant.revoked_at ? new Date(grant.revoked_at).toLocaleString() : "-"}
                        </div>
                      </div>
                      <Badge variant="secondary">Revoked</Badge>
                    </div>
                  ))}
                </div>
              </section>
            )}

            <div className="text-sm text-muted-foreground">
              Building your own integration? See the{" "}
              <Link to="/developers" className="text-primary hover:underline">Developer Portal</Link>.
            </div>
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
};

export default ConnectedApps;
