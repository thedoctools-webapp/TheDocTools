import { useEffect, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";

type OAuthApp = {
  id: string;
  name: string;
  description: string | null;
  homepage_url: string | null;
  logo_url: string | null;
  redirect_uris: string[];
  scopes: string[];
  status: string;
};

const SCOPE_LABELS: Record<string, string> = {
  openid: "Verify your identity",
  email: "Read your email address",
  profile: "Read your basic profile",
  "tools:read": "List tools you have access to",
  "tools:run": "Run tools on your behalf",
  "files:read": "Read your files",
  "files:write": "Upload and modify your files",
};

function scopeLabel(s: string): string {
  return SCOPE_LABELS[s] ?? `Additional permission: ${s}`;
}

const OAuthAuthorize = () => {
  const [params] = useSearchParams();
  const { user, loading: authLoading } = useAuth();

  const clientId = params.get("client_id") ?? "";
  const redirectUri = params.get("redirect_uri") ?? "";
  const responseType = params.get("response_type") ?? "code";
  const state = params.get("state") ?? "";
  const scopeStr = params.get("scope") ?? "openid email profile";
  const codeChallenge = params.get("code_challenge") ?? "";
  const codeChallengeMethod = params.get("code_challenge_method") ?? "";

  const requestedScopes = useMemo(
    () => scopeStr.split(/\s+/).filter(Boolean),
    [scopeStr],
  );

  const [app, setApp] = useState<OAuthApp | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  // Wave AY: granular scope selection. openid stays required, others opt-out.
  const REQUIRED = new Set(["openid"]);
  const [grantedScopes, setGrantedScopes] = useState<Set<string>>(new Set());

  useEffect(() => {
    setGrantedScopes(new Set(requestedScopes));
  }, [requestedScopes]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      const next = window.location.pathname + window.location.search;
      window.location.href = "/login?next=" + encodeURIComponent(next);
      return;
    }
    if (!clientId || !redirectUri) {
      setError("Missing required parameters: client_id and redirect_uri.");
      setLoading(false);
      return;
    }
    if (responseType !== "code") {
      setError("Unsupported response_type. Only 'code' is supported.");
      setLoading(false);
      return;
    }
    (async () => {
      const { data, error } = await supabase
        .from("oauth_apps")
        .select("id, name, description, homepage_url, logo_url, redirect_uris, scopes, status")
        .eq("client_id", clientId)
        .maybeSingle();
      if (error || !data) {
        setError("Unknown client_id.");
        setLoading(false);
        return;
      }
      if (data.status !== "active") {
        setError(`This OAuth app is ${data.status}.`);
        setLoading(false);
        return;
      }
      if (!(data.redirect_uris ?? []).includes(redirectUri)) {
        setError("redirect_uri is not registered for this client.");
        setLoading(false);
        return;
      }
      setApp(data as OAuthApp);
      setLoading(false);
    })();
  }, [clientId, redirectUri, responseType, authLoading, user]);

  function redirectBack(query: Record<string, string>) {
    const url = new URL(redirectUri);
    for (const [k, v] of Object.entries(query)) url.searchParams.set(k, v);
    if (state) url.searchParams.set("state", state);
    window.location.href = url.toString();
  }

  async function decide(approve: boolean) {
    if (!app) return;
    setBusy(true);
    if (!approve) {
      redirectBack({ error: "access_denied", error_description: "User denied the request." });
      return;
    }
    try {
      const { data, error } = await supabase.functions.invoke("oauth-authorize", {
        body: {
          client_id: clientId,
          redirect_uri: redirectUri,
          scopes: Array.from(grantedScopes),
          code_challenge: codeChallenge || null,
          code_challenge_method: codeChallengeMethod || null,
        },
      });
      if (error || !data?.code) {
        setBusy(false);
        setError(error?.message ?? data?.error ?? "Failed to issue authorization code.");
        return;
      }
      redirectBack({ code: data.code });
    } catch (e: any) {
      setBusy(false);
      setError(e?.message ?? "Authorization failed");
    }
  }

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Authorize {app?.name ?? "app"} | DocTools</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1 flex items-center justify-center py-12 px-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <div className="flex items-center gap-3">
              {app?.logo_url && (
                <img src={app.logo_url} alt="" className="h-10 w-10 rounded" />
              )}
              <div>
                <CardTitle className="text-2xl">
                  {app ? `Connect ${app.name}` : "Authorize connection"}
                </CardTitle>
                <CardDescription>
                  {app
                    ? `${app.name} wants to access your DocTools account.`
                    : "Reviewing authorization request..."}
                </CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent className="space-y-4">
            {loading && <p className="text-sm text-muted-foreground">Loading...</p>}
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {app && !error && (
              <>
                {app.description && (
                  <p className="text-sm text-muted-foreground">{app.description}</p>
                )}
                <div className="text-xs text-muted-foreground break-all">
                  Signed in as <span className="font-medium">{user?.email}</span>
                </div>
                <div className="text-xs text-muted-foreground break-all">
                  Redirect: <span className="font-mono">{redirectUri}</span>
                </div>
                <div>
                  <p className="text-sm font-medium mb-2">Choose what {app.name} can do:</p>
                  <ul className="space-y-2 text-sm">
                    {requestedScopes.map((s) => {
                      const required = REQUIRED.has(s);
                      const checked = grantedScopes.has(s);
                      return (
                        <li key={s} className="flex items-start gap-3">
                          <Checkbox
                            id={`scope-${s}`}
                            checked={checked}
                            disabled={required}
                            onCheckedChange={(v) => {
                              setGrantedScopes((prev) => {
                                const next = new Set(prev);
                                if (v) next.add(s); else next.delete(s);
                                return next;
                              });
                            }}
                          />
                          <label htmlFor={`scope-${s}`} className="flex-1 cursor-pointer">
                            <span className="block">{scopeLabel(s)}</span>
                            <span className="block text-xs text-muted-foreground font-mono">
                              {s}{required ? " · required" : ""}
                            </span>
                          </label>
                        </li>
                      );
                    })}
                  </ul>
                </div>
                <p className="text-xs text-muted-foreground">
                  This does not bypass DocTools permissions or backend policies. You can revoke access at any time.
                </p>
                <div className="flex gap-2 pt-2">
                  <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>
                    {busy ? "Working..." : `Authorize ${app.name}`}
                  </Button>
                  <Button variant="outline" className="flex-1" disabled={busy} onClick={() => decide(false)}>
                    Cancel
                  </Button>
                </div>
              </>
            )}
          </CardContent>
        </Card>
      </main>
      <Footer />
    </div>
  );
};

export default OAuthAuthorize;
