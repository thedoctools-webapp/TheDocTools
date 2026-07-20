import { useState } from "react";
import { Link } from "react-router-dom";
import SEOHead from "@/components/SEOHead";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { toast } from "sonner";
import { Copy, Download, ExternalLink } from "lucide-react";

const PLATFORMS = [
  {
    id: "wordpress",
    name: "WordPress",
    file: "/plugins/wordpress/doctools-signin.php",
    filename: "doctools-signin.php",
    install:
      "Upload to wp-content/plugins/, activate, then configure Client ID under Settings → DocTools SSO. Use the shortcode [doctools_signin] anywhere.",
    snippet: `[doctools_signin label="Sign in with DocTools" theme="dark"]`,
  },
  {
    id: "shopify",
    name: "Shopify",
    file: "/plugins/shopify/doctools-signin.liquid",
    filename: "doctools-signin.liquid",
    install:
      "Copy to snippets/doctools-signin.liquid. Add theme settings doctools_client_id / doctools_redirect_uri / doctools_scope. Then render anywhere.",
    snippet: `{% render 'doctools-signin', label: 'Sign in with DocTools', theme: 'dark' %}`,
  },
  {
    id: "framer",
    name: "Framer",
    file: "/plugins/framer/DocToolsSignIn.tsx",
    filename: "DocToolsSignIn.tsx",
    install:
      "Framer → Assets → Code → New Code Component. Paste, then set Client ID and Redirect URI from the property panel.",
    snippet: `<DocToolsSignIn clientId="YOUR_CLIENT_ID" redirectUri="https://your.site/callback" />`,
  },
];

export default function LoginPlugins() {
  const [active, setActive] = useState(PLATFORMS[0].id);
  const copy = (v: string) => {
    navigator.clipboard.writeText(v);
    toast.success("Copied");
  };

  return (
    <div className="container mx-auto max-w-4xl px-4 py-12">
      <SEOHead
        title="Login with DocTools | WordPress, Shopify, Framer plugins"
        description="Drop-in OAuth 2.1 + PKCE plugins to add 'Sign in with DocTools' to WordPress, Shopify, and Framer sites."
      />
      <div className="mb-8">
        <h1 className="text-3xl font-bold mb-2">Login with DocTools</h1>
        <p className="text-muted-foreground">
          Drop-in adapters for WordPress, Shopify, and Framer. All wrap the same
          zero-dependency PKCE SDK — no client secret needed.
        </p>
        <div className="mt-4 flex gap-2">
          <Button asChild variant="outline" size="sm">
            <Link to="/developers/signin-button">
              Button generator <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
          <Button asChild variant="outline" size="sm">
            <Link to="/developers/oauth-apps">
              Manage OAuth apps <ExternalLink className="ml-1 h-3 w-3" />
            </Link>
          </Button>
        </div>
      </div>

      <Tabs value={active} onValueChange={setActive}>
        <TabsList className="grid w-full grid-cols-3">
          {PLATFORMS.map((p) => (
            <TabsTrigger key={p.id} value={p.id}>
              {p.name}
            </TabsTrigger>
          ))}
        </TabsList>
        {PLATFORMS.map((p) => (
          <TabsContent key={p.id} value={p.id}>
            <Card>
              <CardHeader>
                <CardTitle>{p.name} plugin</CardTitle>
              </CardHeader>
              <CardContent className="space-y-4">
                <p className="text-muted-foreground text-sm">{p.install}</p>

                <div className="flex flex-wrap gap-2">
                  <Button asChild>
                    <a href={p.file} download={p.filename}>
                      <Download className="mr-2 h-4 w-4" />
                      Download {p.filename}
                    </a>
                  </Button>
                  <Button variant="outline" asChild>
                    <a href={p.file} target="_blank" rel="noreferrer">
                      View source <ExternalLink className="ml-2 h-3 w-3" />
                    </a>
                  </Button>
                </div>

                <div>
                  <div className="mb-2 text-xs font-medium text-muted-foreground uppercase">
                    Usage
                  </div>
                  <pre className="bg-muted overflow-x-auto rounded-lg p-4 text-xs">
                    <code>{p.snippet}</code>
                  </pre>
                  <Button
                    size="sm"
                    variant="ghost"
                    className="mt-2"
                    onClick={() => copy(p.snippet)}
                  >
                    <Copy className="mr-2 h-3 w-3" /> Copy
                  </Button>
                </div>
              </CardContent>
            </Card>
          </TabsContent>
        ))}
      </Tabs>

      <Card className="mt-6">
        <CardHeader>
          <CardTitle>How it works</CardTitle>
        </CardHeader>
        <CardContent className="text-muted-foreground text-sm space-y-2">
          <p>
            Every plugin loads <code>/sdk/signin.js</code> and calls the same
            OAuth 2.1 authorize + token endpoints. PKCE (S256) is generated
            client-side; state and nonce are validated on callback.
          </p>
          <p>
            Register your Client ID and Redirect URI at{" "}
            <Link to="/developers/oauth-apps" className="underline">
              /developers/oauth-apps
            </Link>{" "}
            before publishing.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
