// Wave AZ | "Sign in with DocTools" button generator.
// Developers pick a client_id, redirect URI, scopes, and style variant and
// receive a copy-pasteable one-line <script> snippet backed by /sdk/signin.js.
import { useEffect, useMemo, useState } from "react";
import { KeyRound, Copy, Check, ExternalLink } from "lucide-react";
import { Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { notify } from "@/lib/notify";

type OAuthApp = { id: string; client_id: string; name: string; redirect_uris: string[] | null };

const ORIGIN = typeof window !== "undefined" ? window.location.origin : "https://thedoctools.lovable.app";
const SDK_URL = `${ORIGIN}/sdk/signin.js`;

const SCOPE_PRESETS = [
  { value: "openid profile email", label: "Basic profile (openid profile email)" },
  { value: "openid profile email tools:read", label: "+ read tools" },
  { value: "openid profile email tools:read executions:read", label: "+ read executions" },
];

const VARIANTS = [
  { value: "dark", label: "Dark", bg: "#0B1220", fg: "#E6ECFF", border: "#1f2a44" },
  { value: "light", label: "Light", bg: "#FFFFFF", fg: "#0B1220", border: "#D6DDEE" },
  { value: "brand", label: "Brand", bg: "#5B8CFF", fg: "#0B1220", border: "#5B8CFF" },
] as const;

const SignInButtonGenerator = () => {
  const { user } = useAuth();
  const [apps, setApps] = useState<OAuthApp[]>([]);
  const [clientId, setClientId] = useState("");
  const [redirectUri, setRedirectUri] = useState(`${ORIGIN}/callback`);
  const [scope, setScope] = useState(SCOPE_PRESETS[0].value);
  const [label, setLabel] = useState("Sign in with DocTools");
  const [variant, setVariant] = useState<(typeof VARIANTS)[number]["value"]>("dark");
  const [copied, setCopied] = useState<string | null>(null);

  useEffect(() => {
    if (!user) return;
    (async () => {
      const { data } = await supabase
        .from("oauth_apps")
        .select("id, client_id, name, redirect_uris")
        .eq("owner_id", user.id)
        .order("created_at", { ascending: false });
      if (data) {
        setApps(data as OAuthApp[]);
        if (data.length && !clientId) {
          setClientId(data[0].client_id);
          if (data[0].redirect_uris?.length) setRedirectUri(data[0].redirect_uris[0]);
        }
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user]);

  const snippet = useMemo(
    () =>
      `<div id="doctools-signin"></div>\n<script src="${SDK_URL}"\n  data-client-id="${clientId || "YOUR_CLIENT_ID"}"\n  data-redirect-uri="${redirectUri}"\n  data-scope="${scope}"\n  data-label="${label}"\n  data-selector="#doctools-signin"\n  defer></script>`,
    [clientId, redirectUri, scope, label],
  );

  const reactSnippet = useMemo(
    () =>
      `import { useEffect } from "react";\n\nexport function SignInWithDocTools() {\n  useEffect(() => {\n    const s = document.createElement("script");\n    s.src = "${SDK_URL}";\n    s.defer = true;\n    s.dataset.clientId = "${clientId || "YOUR_CLIENT_ID"}";\n    s.dataset.redirectUri = "${redirectUri}";\n    s.dataset.scope = "${scope}";\n    s.dataset.label = "${label}";\n    s.dataset.selector = "#doctools-signin";\n    document.body.appendChild(s);\n    return () => { s.remove(); };\n  }, []);\n  return <div id="doctools-signin" />;\n}`,
    [clientId, redirectUri, scope, label],
  );

  const programmatic = useMemo(
    () =>
      `<script src="${SDK_URL}" defer></script>\n<script>\n  window.addEventListener("load", () => {\n    DocToolsAuth.init({\n      clientId: "${clientId || "YOUR_CLIENT_ID"}",\n      redirectUri: "${redirectUri}",\n      scope: "${scope}",\n    });\n    document.getElementById("login").addEventListener("click", () => DocToolsAuth.signIn());\n  });\n</script>`,
    [clientId, redirectUri, scope],
  );

  const callbackSnippet = useMemo(
    () =>
      `// On your /callback page:\nconst { code, error } = DocToolsAuth.parseCallback();\nif (error) console.error(error);\nelse {\n  const tokens = await DocToolsAuth.exchange(code);\n  // tokens.access_token, tokens.id_token, tokens.refresh_token\n}`,
    [],
  );

  const copy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(id);
      notify.success("Copied to clipboard");
      setTimeout(() => setCopied((c) => (c === id ? null : c)), 1500);
    } catch {
      notify.danger("Could not copy");
    }
  };

  const active = VARIANTS.find((v) => v.value === variant)!;

  return (
    <div className="mx-auto max-w-5xl space-y-6 p-6">
      <header className="space-y-2">
        <div className="flex items-center gap-2 text-primary">
          <KeyRound className="h-5 w-5" />
          <span className="text-xs uppercase tracking-widest">Developers</span>
        </div>
        <h1 className="font-heading text-3xl">Sign in with DocTools</h1>
        <p className="text-sm text-muted-foreground">
          Drop-in OAuth 2.1 + PKCE login for any third-party site. One line of HTML, no backend required for the browser flow.
        </p>
        <div className="flex flex-wrap gap-2 text-xs">
          <Link className="text-primary underline" to="/developers/oauth-apps">Manage OAuth apps</Link>
          <span className="text-muted-foreground">|</span>
          <a
            className="text-primary underline inline-flex items-center gap-1"
            href="/.well-known/oauth-authorization-server"
            target="_blank"
            rel="noreferrer"
          >
            Discovery <ExternalLink className="h-3 w-3" />
          </a>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Configure</CardTitle>
            <CardDescription>Values are baked into the snippet below.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="app">OAuth app</Label>
              {apps.length > 0 ? (
                <Select
                  value={clientId}
                  onValueChange={(v) => {
                    setClientId(v);
                    const app = apps.find((a) => a.client_id === v);
                    if (app?.redirect_uris?.length) setRedirectUri(app.redirect_uris[0]);
                  }}
                >
                  <SelectTrigger id="app"><SelectValue placeholder="Pick an app" /></SelectTrigger>
                  <SelectContent>
                    {apps.map((a) => (
                      <SelectItem key={a.id} value={a.client_id}>{a.name} | {a.client_id.slice(0, 12)}...</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <Input id="app" value={clientId} onChange={(e) => setClientId(e.target.value)} placeholder="dtc_..." />
              )}
              {apps.length === 0 && user ? (
                <p className="text-xs text-muted-foreground">
                  No apps yet | <Link className="text-primary underline" to="/developers/oauth-apps">Register one</Link>
                </p>
              ) : null}
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="redirect">Redirect URI</Label>
              <Input id="redirect" value={redirectUri} onChange={(e) => setRedirectUri(e.target.value)} placeholder="https://your.app/callback" />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="scope">Scopes</Label>
              <Select value={scope} onValueChange={setScope}>
                <SelectTrigger id="scope"><SelectValue /></SelectTrigger>
                <SelectContent>
                  {SCOPE_PRESETS.map((s) => (
                    <SelectItem key={s.value} value={s.value}>{s.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="label">Button label</Label>
              <Input id="label" value={label} onChange={(e) => setLabel(e.target.value)} />
            </div>
            <div className="space-y-1.5">
              <Label>Style</Label>
              <div className="flex gap-2">
                {VARIANTS.map((v) => (
                  <Button
                    key={v.value}
                    type="button"
                    variant={variant === v.value ? "default" : "outline"}
                    size="sm"
                    onClick={() => setVariant(v.value)}
                  >
                    {v.label}
                  </Button>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Live preview</CardTitle>
            <CardDescription>How the rendered button looks on your site.</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="flex min-h-40 items-center justify-center rounded-lg border bg-muted/30 p-6">
              <button
                type="button"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 8,
                  padding: "10px 16px",
                  borderRadius: 10,
                  border: `1px solid ${active.border}`,
                  background: active.bg,
                  color: active.fg,
                  font: "600 14px/1 Inter, -apple-system, Segoe UI, sans-serif",
                  cursor: "pointer",
                }}
                onClick={() => notify.info("Preview only | live buttons open the DocTools consent screen")}
              >
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden>
                  <path d="M4 6h12a4 4 0 010 8H8a4 4 0 000 8h12" stroke={active.value === "brand" ? "#0B1220" : "#5B8CFF"} strokeWidth={2.2} strokeLinecap="round" />
                </svg>
                <span>{label}</span>
              </button>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Copy-paste snippet</CardTitle>
          <CardDescription>Works in any HTML page. The SDK handles PKCE, state, and nonce automatically.</CardDescription>
        </CardHeader>
        <CardContent>
          <Tabs defaultValue="html">
            <TabsList>
              <TabsTrigger value="html">HTML (one-liner)</TabsTrigger>
              <TabsTrigger value="react">React</TabsTrigger>
              <TabsTrigger value="js">Programmatic</TabsTrigger>
              <TabsTrigger value="callback">Callback</TabsTrigger>
            </TabsList>
            {[
              { id: "html", body: snippet },
              { id: "react", body: reactSnippet },
              { id: "js", body: programmatic },
              { id: "callback", body: callbackSnippet },
            ].map((tab) => (
              <TabsContent key={tab.id} value={tab.id} className="relative">
                <pre className="max-h-96 overflow-auto rounded-lg border bg-muted/40 p-4 font-mono text-xs leading-relaxed">
                  <code>{tab.body}</code>
                </pre>
                <Button
                  size="sm"
                  variant="secondary"
                  className="absolute right-2 top-2 gap-1.5"
                  onClick={() => copy(tab.id, tab.body)}
                >
                  {copied === tab.id ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                  {copied === tab.id ? "Copied" : "Copy"}
                </Button>
              </TabsContent>
            ))}
          </Tabs>
        </CardContent>
      </Card>
    </div>
  );
};

export default SignInButtonGenerator;
