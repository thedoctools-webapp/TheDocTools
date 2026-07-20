import { useEffect, useState } from "react";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Link } from "react-router-dom";

type Event = {
  id: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  diff: Record<string, unknown> | null;
  created_at: string;
};

const ACTION_LABELS: Record<string, string> = {
  "oauth.authorize": "App authorized",
  "oauth.token.issued": "Access token issued",
  "oauth.token.revoked": "Access token revoked",
  "oauth.grant.revoked": "Consent revoked",
};

function variantFor(action: string): "default" | "secondary" | "destructive" | "outline" {
  if (action.includes("revoke")) return "destructive";
  if (action.includes("issued")) return "secondary";
  return "outline";
}

export default function OAuthEvents() {
  const { user } = useAuth();
  const [rows, setRows] = useState<Event[] | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase.rpc("get_my_oauth_events", { _limit: 200 });
      setRows((data ?? []) as Event[]);
    })();
  }, [user]);

  return (
    <>
      <Helmet>
        <title>OAuth activity | DocTools</title>
        <meta name="description" content="Recent OAuth events on your account: authorizations, token issues and revocations." />
        <link rel="canonical" href="/settings/oauth-events" />
      </Helmet>
      <Header />
      <main className="container mx-auto px-4 py-10 max-w-4xl">
        <header className="mb-6 flex items-end justify-between gap-4 flex-wrap">
          <div>
            <h1 className="text-3xl font-bold tracking-tight">OAuth activity</h1>
            <p className="text-muted-foreground">Recent authorization and token events on your account.</p>
          </div>
          <Link to="/settings/connected-apps" className="text-sm underline">Manage connected apps</Link>
        </header>

        {!rows ? (
          <div className="space-y-2">
            {Array.from({ length: 6 }).map((_, i) => <Skeleton key={i} className="h-20 w-full" />)}
          </div>
        ) : rows.length === 0 ? (
          <Card>
            <CardHeader>
              <CardTitle>No events yet</CardTitle>
              <CardDescription>
                Once you connect a third-party app, its authorize and token events will appear here.
              </CardDescription>
            </CardHeader>
          </Card>
        ) : (
          <div className="space-y-2">
            {rows.map((r) => (
              <Card key={r.id}>
                <CardHeader className="py-3">
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant={variantFor(r.action)} className="font-mono text-xs">{r.action}</Badge>
                      <span className="text-sm">{ACTION_LABELS[r.action] ?? r.action}</span>
                    </div>
                    <span className="text-xs text-muted-foreground">{new Date(r.created_at).toLocaleString()}</span>
                  </div>
                </CardHeader>
                {r.diff && Object.keys(r.diff).length > 0 && (
                  <CardContent className="py-2">
                    <pre className="text-xs bg-muted p-2 rounded overflow-x-auto max-h-32">
                      {JSON.stringify(r.diff, null, 2)}
                    </pre>
                  </CardContent>
                )}
              </Card>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </>
  );
}
