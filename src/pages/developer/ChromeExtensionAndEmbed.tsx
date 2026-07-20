import { useState } from "react";
import { Helmet } from "react-helmet-async";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Download, Chrome, Code2, Flame, Compass } from "lucide-react";

export default function ChromeExtensionAndEmbed() {
  const [tool, setTool] = useState("merge-pdf");
  const [height, setHeight] = useState("640");
  const [theme, setTheme] = useState("dark");
  const origin = typeof window !== "undefined" ? window.location.origin : "https://thedoctools.lovable.app";

  const embedSnippet = `<script src="${origin}/embed.js"
        data-tool="${tool}"
        data-theme="${theme}"
        data-height="${height}"><\/script>`;

  const iframeSnippet = `<iframe
  src="${origin}/${tool}?embed=1&theme=${theme}"
  style="width:100%;height:${height}px;border:0;border-radius:12px"
  allow="clipboard-write; fullscreen"
  loading="lazy"
  title="DocTools: ${tool}"></iframe>`;

  const copy = async (text: string, label: string) => {
    await navigator.clipboard.writeText(text);
    toast.success(`${label} copied`);
  };

  const downloadZip = (path: string, filename: string) => {
    fetch(path)
      .then((res) => {
        if (!res.ok) throw new Error(`Download failed: ${res.status}`);
        return res.blob();
      })
      .then((blob) => {
        const a = document.createElement("a");
        a.href = URL.createObjectURL(blob);
        a.download = filename;
        a.click();
        URL.revokeObjectURL(a.href);
      })
      .catch((err) => toast.error(err.message));
  };
  const downloadExtension = () => downloadZip("/doctools-signin-extension.zip", "doctools-signin-extension.zip");
  const downloadFirefox = () => downloadZip("/doctools-signin-firefox.zip", "doctools-signin-firefox.zip");

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Helmet>
        <title>Chrome Extension & Iframe Embed | DocTools Developers</title>
        <meta
          name="description"
          content="Install the DocTools Chrome extension for one-click sign-in and embed any DocTools utility as an iframe on your own site."
        />
      </Helmet>
      <Header />
      <main className="flex-1 container mx-auto max-w-5xl px-4 py-12">
        <h1 className="text-3xl font-bold mb-2">Chrome extension & iframe embed</h1>
        <p className="text-muted-foreground mb-8">
          Ship "Sign in with DocTools" as a browser action, or drop any DocTools utility into your own site as a sandboxed iframe.
        </p>

        <Tabs defaultValue="extension" className="space-y-6">
          <TabsList>
            <TabsTrigger value="extension"><Chrome className="mr-2 h-4 w-4" />Chrome</TabsTrigger>
            <TabsTrigger value="firefox"><Flame className="mr-2 h-4 w-4" />Firefox / Safari</TabsTrigger>
            <TabsTrigger value="embed"><Code2 className="mr-2 h-4 w-4" />Iframe embed</TabsTrigger>
          </TabsList>

          <TabsContent value="firefox" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Compass className="h-5 w-5" />Firefox & Safari extension</CardTitle>
                <CardDescription>
                  WebExtension port using the standard <code>browser.*</code> namespace. One source, two browsers.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={downloadFirefox}>
                  <Download className="mr-2 h-4 w-4" />
                  Download Firefox / Safari extension (.zip)
                </Button>

                <div>
                  <h3 className="font-semibold mb-2">Firefox (temporary install)</h3>
                  <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1">
                    <li>Unzip the downloaded file.</li>
                    <li>Open <code>about:debugging#/runtime/this-firefox</code>.</li>
                    <li>Click <strong>Load Temporary Add-on</strong> and pick <code>manifest.json</code>.</li>
                    <li>For permanent installs, submit the zip to <a className="underline" href="https://addons.mozilla.org/developers/" target="_blank" rel="noreferrer">addons.mozilla.org</a> for signing.</li>
                  </ol>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">Safari (macOS 13+ / iOS 16.4+)</h3>
                  <p className="text-sm text-muted-foreground mb-2">
                    Safari runs the same WebExtension source but needs a native app wrapper. Convert with Apple's tooling:
                  </p>
                  <pre className="bg-muted overflow-x-auto rounded-lg p-4 text-xs"><code>{`xcrun safari-web-extension-converter ./extension-firefox \\
  --bundle-identifier app.doctools.signin \\
  --project-location ./safari-build \\
  --swift --no-open`}</code></pre>
                  <p className="text-sm text-muted-foreground mt-2">
                    Open the generated Xcode project, enable your signing team, and run. The popup, PKCE flow, and token storage all work unchanged.
                  </p>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="extension" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>DocTools Sign-in extension</CardTitle>
                <CardDescription>
                  MV3 Chromium extension. Uses OAuth 2.1 + PKCE and <code>chrome.identity.launchWebAuthFlow</code>. Works in Chrome, Edge, Brave, Arc, Opera.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={downloadExtension}>
                  <Download className="mr-2 h-4 w-4" />
                  Download extension (.zip)
                </Button>

                <div>
                  <h3 className="font-semibold mb-2">Install (unpacked)</h3>
                  <ol className="list-decimal list-inside text-sm text-muted-foreground space-y-1">
                    <li>Unzip the downloaded file.</li>
                    <li>Open <code>chrome://extensions</code>.</li>
                    <li>Enable <strong>Developer mode</strong> (top-right toggle).</li>
                    <li>Click <strong>Load unpacked</strong> and select the unzipped folder.</li>
                    <li>Click the toolbar icon, paste your Client ID, and sign in.</li>
                  </ol>
                </div>

                <div>
                  <h3 className="font-semibold mb-2">How it works</h3>
                  <ul className="list-disc list-inside text-sm text-muted-foreground space-y-1">
                    <li>Generates a fresh PKCE verifier / S256 challenge on every sign-in.</li>
                    <li>Redirects through <code>chrome.identity.getRedirectURL()</code>, exchanged at <code>/oauth-token</code>.</li>
                    <li>Access + refresh tokens are stored in <code>chrome.storage.local</code>, never on a remote server.</li>
                    <li>Revoke at any time from <a href="/settings/connected-apps" className="underline">Connected apps</a>.</li>
                  </ul>
                </div>
              </CardContent>
            </Card>
          </TabsContent>

          <TabsContent value="embed" className="space-y-4">
            <Card>
              <CardHeader>
                <CardTitle>Configure</CardTitle>
                <CardDescription>Drop any DocTools utility into your site. Files stay in the visitor's browser.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-3">
                  <div>
                    <Label>Tool slug</Label>
                    <Input value={tool} onChange={(e) => setTool(e.target.value)} placeholder="merge-pdf" />
                  </div>
                  <div>
                    <Label>Theme</Label>
                    <Input value={theme} onChange={(e) => setTheme(e.target.value)} placeholder="dark | light" />
                  </div>
                  <div>
                    <Label>Height (px)</Label>
                    <Input value={height} onChange={(e) => setHeight(e.target.value)} placeholder="640" />
                  </div>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-sm">Script tag (recommended)</h3>
                    <Button size="sm" variant="outline" onClick={() => copy(embedSnippet, "Script tag")}>Copy</Button>
                  </div>
                  <pre className="bg-muted overflow-x-auto rounded-lg p-4 text-xs"><code>{embedSnippet}</code></pre>
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <h3 className="font-semibold text-sm">Raw iframe</h3>
                    <Button size="sm" variant="outline" onClick={() => copy(iframeSnippet, "Iframe")}>Copy</Button>
                  </div>
                  <pre className="bg-muted overflow-x-auto rounded-lg p-4 text-xs"><code>{iframeSnippet}</code></pre>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Live preview</CardTitle>
              </CardHeader>
              <CardContent>
                <iframe
                  title="preview"
                  src={`/${tool}?embed=1&theme=${theme}`}
                  style={{ width: "100%", height: `${parseInt(height, 10) || 640}px`, border: 0, borderRadius: 12 }}
                  allow="clipboard-write; fullscreen"
                  loading="lazy"
                />
              </CardContent>
            </Card>
          </TabsContent>
        </Tabs>
      </main>
      <Footer />
    </div>
  );
}
