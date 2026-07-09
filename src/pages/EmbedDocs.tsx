import { useMemo, useState } from "react";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export default function EmbedDocs() {
  const [tool, setTool] = useState("merge-pdf");
  const [height, setHeight] = useState("640");
  const [theme, setTheme] = useState("dark");

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const snippet = useMemo(
    () =>
      `<script src="${origin}/embed.js"\n        data-tool="${tool}"\n        data-theme="${theme}"\n        data-height="${height}"><\/script>`,
    [origin, tool, theme, height],
  );

  const copy = async () => {
    await navigator.clipboard.writeText(snippet);
    toast.success("Embed snippet copied");
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <SEOHead
        title="Embed DocTools | Widget Documentation"
        description="Drop any DocTools utility into your own site with a single script tag. Configure the tool, theme, and height."
      />
      <h1 className="mb-2 text-3xl font-bold">Embed Widget</h1>
      <p className="text-muted-foreground mb-8">
        Add any DocTools utility to your website with a single script tag. Files stay in the visitor's browser.
      </p>

      <Card>
        <CardHeader>
          <CardTitle>Configure</CardTitle>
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

          <pre className="bg-muted overflow-x-auto rounded-lg p-4 text-xs">
            <code>{snippet}</code>
          </pre>
          <Button onClick={copy}>Copy snippet</Button>
        </CardContent>
      </Card>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>Live preview</CardTitle>
        </CardHeader>
        <CardContent>
          <iframe
            title="preview"
            src={`/${tool}?embed=1&theme=${theme}`}
            style={{ width: "100%", height: `${parseInt(height, 10) || 640}px`, border: 0, borderRadius: 12 }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
