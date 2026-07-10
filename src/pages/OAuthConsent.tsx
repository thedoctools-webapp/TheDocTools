import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { supabase } from "@/integrations/supabase/client";

// Beta @supabase/supabase-js OAuth namespace — typed locally.
type OAuthMethods = {
  getAuthorizationDetails: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  approveAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
  denyAuthorization: (id: string) => Promise<{ data: any; error: { message: string } | null }>;
};

function oauth(): OAuthMethods {
  return (supabase.auth as unknown as { oauth: OAuthMethods }).oauth;
}

const OAuthConsent = () => {
  const [params] = useSearchParams();
  const authorizationId = params.get("authorization_id") ?? "";
  const [details, setDetails] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let active = true;
    (async () => {
      if (!authorizationId) {
        setError("Missing authorization_id");
        return;
      }
      const { data: sess } = await supabase.auth.getSession();
      if (!sess.session) {
        const next = window.location.pathname + window.location.search;
        window.location.href = "/login?next=" + encodeURIComponent(next);
        return;
      }
      try {
        const { data, error } = await oauth().getAuthorizationDetails(authorizationId);
        if (!active) return;
        if (error) {
          setError(error.message);
          return;
        }
        const immediate = data?.redirect_url ?? data?.redirect_to;
        if (immediate && !data?.client) {
          window.location.href = immediate;
          return;
        }
        setDetails(data);
      } catch (e: any) {
        if (active) setError(e?.message ?? "Failed to load authorization request");
      }
    })();
    return () => {
      active = false;
    };
  }, [authorizationId]);

  async function decide(approve: boolean) {
    setBusy(true);
    try {
      const { data, error } = approve
        ? await oauth().approveAuthorization(authorizationId)
        : await oauth().denyAuthorization(authorizationId);
      if (error) {
        setBusy(false);
        setError(error.message);
        return;
      }
      const target = data?.redirect_url ?? data?.redirect_to;
      if (!target) {
        setBusy(false);
        setError("No redirect returned by the authorization server.");
        return;
      }
      window.location.href = target;
    } catch (e: any) {
      setBusy(false);
      setError(e?.message ?? "Authorization failed");
    }
  }

  const clientName = details?.client?.name ?? details?.client?.client_name ?? "an app";
  const redirectUri: string | undefined =
    details?.client?.redirect_uris?.[0] ?? details?.redirect_uri;
  const scopes: string[] = Array.isArray(details?.scopes)
    ? details.scopes
    : typeof details?.scope === "string"
      ? details.scope.split(/\s+/).filter(Boolean)
      : [];

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Authorize connection | DocTools</title>
        <meta name="robots" content="noindex,nofollow" />
      </Helmet>
      <Header />
      <main className="flex-1 flex items-center justify-center py-12 px-4">
        <Card className="w-full max-w-md">
          <CardHeader>
            <CardTitle className="text-2xl">
              {details ? `Connect ${clientName} to DocTools` : "Authorize connection"}
            </CardTitle>
            <CardDescription>
              {details
                ? `${clientName} will be able to call DocTools MCP tools while you are signed in.`
                : "Reviewing authorization request..."}
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {error && (
              <div className="rounded-md border border-destructive/40 bg-destructive/10 p-3 text-sm text-destructive">
                {error}
              </div>
            )}
            {!details && !error && (
              <p className="text-sm text-muted-foreground">Loading...</p>
            )}
            {details && (
              <>
                {redirectUri && (
                  <div className="text-xs text-muted-foreground break-all">
                    Redirect: <span className="font-mono">{redirectUri}</span>
                  </div>
                )}
                <ul className="space-y-2 text-sm">
                  <li>Share your basic profile</li>
                  <li>Share your email address</li>
                  <li>Call the app's MCP tools as you (list tools, read profile, read your tool history)</li>
                  {scopes
                    .filter((s) => !["openid", "email", "profile"].includes(s))
                    .map((s) => (
                      <li key={s}>Additional permission requested: {s}</li>
                    ))}
                </ul>
                <p className="text-xs text-muted-foreground">
                  This does not bypass DocTools permissions or backend policies.
                </p>
                <div className="flex gap-2 pt-2">
                  <Button className="flex-1" disabled={busy} onClick={() => decide(true)}>
                    {busy ? "Working..." : "Approve"}
                  </Button>
                  <Button
                    variant="outline"
                    className="flex-1"
                    disabled={busy}
                    onClick={() => decide(false)}
                  >
                    Cancel connection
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

export default OAuthConsent;
