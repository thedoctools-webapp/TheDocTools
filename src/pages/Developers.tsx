// Public developer portal. Renders the current OpenAPI spec with expandable
// endpoints, parameter tables, request/response examples, and a copy-ready
// curl snippet for each operation.
import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { ChevronDown, Code2, Copy, Download, ExternalLink, Lock } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from "@/components/ui/collapsible";
import PageSkeleton from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

interface Spec {
  id: string;
  version: string;
  spec: any;
  notes: string | null;
  is_current: boolean;
  updated_at: string;
}

interface Endpoint {
  path: string;
  method: string;
  op: any;
}

const METHOD_COLORS: Record<string, string> = {
  get: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  post: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  put: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  patch: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  delete: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

const copyText = async (text: string, label = "Copied") => {
  try {
    await navigator.clipboard.writeText(text);
    toast.success(label);
  } catch {
    toast.error("Copy failed");
  }
};

function sampleFromSchema(schema: any): any {
  if (!schema) return null;
  if (schema.example !== undefined) return schema.example;
  if (schema.default !== undefined) return schema.default;
  if (schema.enum?.length) return schema.enum[0];
  switch (schema.type) {
    case "string": return schema.format === "date-time" ? new Date().toISOString() : "string";
    case "integer":
    case "number": return 0;
    case "boolean": return true;
    case "array": return [sampleFromSchema(schema.items)];
    case "object": {
      const out: Record<string, any> = {};
      for (const [k, v] of Object.entries<any>(schema.properties ?? {})) out[k] = sampleFromSchema(v);
      return out;
    }
    default: return null;
  }
}

function buildCurl(baseUrl: string, ep: Endpoint): string {
  const method = ep.method.toUpperCase();
  const lines = [`curl -X ${method} '${baseUrl}${ep.path}' \\`, `  -H 'Authorization: Bearer $DOCTOOLS_API_KEY' \\`];
  const body = ep.op?.requestBody?.content?.["application/json"]?.schema;
  if (body) {
    lines.push(`  -H 'Content-Type: application/json' \\`);
    lines.push(`  -d '${JSON.stringify(sampleFromSchema(body), null, 2)}'`);
  } else {
    lines[lines.length - 1] = lines[lines.length - 1].replace(/ \\$/, "");
  }
  return lines.join("\n");
}

function EndpointRow({ ep, baseUrl }: { ep: Endpoint; baseUrl: string }) {
  const [open, setOpen] = useState(false);
  const params: any[] = ep.op?.parameters ?? [];
  const responses = ep.op?.responses ?? {};
  const requestSchema = ep.op?.requestBody?.content?.["application/json"]?.schema;
  const secured = (ep.op?.security ?? []).length > 0;

  return (
    <Collapsible open={open} onOpenChange={setOpen} className="border-b last:border-b-0">
      <CollapsibleTrigger className="w-full py-3 flex items-center gap-3 hover:bg-muted/40 px-2 -mx-2 rounded text-left">
        <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded border ${METHOD_COLORS[ep.method] ?? ""}`}>
          {ep.method}
        </span>
        <code className="text-sm">{ep.path}</code>
        {ep.op?.summary && <span className="text-xs text-muted-foreground truncate hidden sm:inline">| {ep.op.summary}</span>}
        <div className="ml-auto flex items-center gap-2">
          {secured && <Lock className="h-3 w-3 text-muted-foreground" aria-label="Requires auth" />}
          {(ep.op?.tags ?? []).slice(0, 2).map((t: string) => (
            <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>
          ))}
          <ChevronDown className={`h-4 w-4 transition-transform ${open ? "rotate-180" : ""}`} />
        </div>
      </CollapsibleTrigger>
      <CollapsibleContent className="pb-4 pt-1 space-y-4 text-sm">
        {ep.op?.description && <p className="text-muted-foreground">{ep.op.description}</p>}

        {params.length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">Parameters</div>
            <div className="border rounded overflow-hidden">
              <table className="w-full text-xs">
                <thead className="bg-muted/50">
                  <tr>
                    <th className="text-left px-2 py-1.5">Name</th>
                    <th className="text-left px-2 py-1.5">In</th>
                    <th className="text-left px-2 py-1.5">Type</th>
                    <th className="text-left px-2 py-1.5">Required</th>
                  </tr>
                </thead>
                <tbody>
                  {params.map((p, i) => (
                    <tr key={i} className="border-t">
                      <td className="px-2 py-1.5 font-mono">{p.name}</td>
                      <td className="px-2 py-1.5">{p.in}</td>
                      <td className="px-2 py-1.5 font-mono text-muted-foreground">{p.schema?.type ?? "any"}</td>
                      <td className="px-2 py-1.5">{p.required ? "yes" : "no"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {requestSchema && (
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">Request body</div>
            <pre className="bg-muted/50 border rounded p-3 text-xs overflow-x-auto">
              {JSON.stringify(sampleFromSchema(requestSchema), null, 2)}
            </pre>
          </div>
        )}

        {Object.keys(responses).length > 0 && (
          <div>
            <div className="text-xs font-semibold uppercase text-muted-foreground mb-1.5">Responses</div>
            <ul className="text-xs space-y-1">
              {Object.entries<any>(responses).map(([code, r]) => (
                <li key={code} className="flex gap-2">
                  <Badge variant="outline" className="font-mono text-[10px]">{code}</Badge>
                  <span className="text-muted-foreground">{r.description ?? ""}</span>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div>
          <div className="flex items-center justify-between mb-1.5">
            <div className="text-xs font-semibold uppercase text-muted-foreground">Try it | curl</div>
            <Button size="sm" variant="ghost" className="h-6 gap-1 text-xs" onClick={() => copyText(buildCurl(baseUrl, ep))}>
              <Copy className="h-3 w-3" /> Copy
            </Button>
          </div>
          <pre className="bg-muted/50 border rounded p-3 text-xs overflow-x-auto">{buildCurl(baseUrl, ep)}</pre>
        </div>
      </CollapsibleContent>
    </Collapsible>
  );
}

export default function Developers() {
  const [tagFilter, setTagFilter] = useState("");

  const { data: current, isLoading } = useQuery({
    queryKey: ["openapi-current"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("openapi_specs")
        .select("*")
        .eq("is_current", true)
        .order("updated_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) throw error;
      return data as unknown as Spec | null;
    },
  });

  const baseUrl = useMemo(() => {
    const servers = current?.spec?.servers;
    if (Array.isArray(servers) && servers[0]?.url) return String(servers[0].url).replace(/\/$/, "");
    return "https://api.doctools.dev/v1";
  }, [current]);

  const endpoints = useMemo<Endpoint[]>(() => {
    const paths = current?.spec?.paths ?? {};
    const out: Endpoint[] = [];
    for (const [path, ops] of Object.entries<any>(paths)) {
      for (const [method, op] of Object.entries<any>(ops ?? {})) {
        if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
        out.push({ path, method, op });
      }
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }, [current]);

  const filtered = useMemo(() => {
    const q = tagFilter.trim().toLowerCase();
    if (!q) return endpoints;
    return endpoints.filter((e) =>
      e.path.toLowerCase().includes(q) ||
      (e.op?.summary ?? "").toLowerCase().includes(q) ||
      (e.op?.tags ?? []).some((t: string) => t.toLowerCase().includes(q)),
    );
  }, [endpoints, tagFilter]);

  const allTags = useMemo(() => {
    const s = new Set<string>();
    endpoints.forEach((e) => (e.op?.tags ?? []).forEach((t: string) => s.add(t)));
    return Array.from(s).sort();
  }, [endpoints]);

  const downloadJson = () => {
    if (!current) return;
    const blob = new Blob([JSON.stringify(current.spec, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url; a.download = `doctools-openapi-${current.version}.json`; a.click();
    URL.revokeObjectURL(url);
  };

  if (isLoading) return <PageSkeleton />;

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-4xl">
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}>
            <div className="mb-8">
              <h1 className="font-display text-4xl font-bold flex items-center gap-3">
                <Code2 className="h-9 w-9 text-primary" /> Developer portal
              </h1>
              <p className="text-muted-foreground mt-2 max-w-2xl">
                Automate DocTools with our REST API. Authenticate with an API key from your dashboard,
                then call any endpoint below.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button asChild variant="outline" size="sm">
                  <a href="/dashboard/api-keys">Manage API keys</a>
                </Button>
                {current && (
                  <Button onClick={downloadJson} size="sm" variant="outline" className="gap-1.5">
                    <Download className="h-3.5 w-3.5" /> OpenAPI JSON
                  </Button>
                )}
                <Button asChild size="sm" variant="ghost" className="gap-1.5">
                  <a href="https://spec.openapis.org/oas/v3.1.0" target="_blank" rel="noreferrer">
                    OpenAPI 3.1 spec <ExternalLink className="h-3 w-3" />
                  </a>
                </Button>
              </div>
            </div>

            {!current ? (
              <Card>
                <CardContent className="py-16 text-center text-muted-foreground">
                  <p>No published OpenAPI spec yet.</p>
                  <p className="text-xs mt-1">Check back soon | REST v1 is rolling out.</p>
                </CardContent>
              </Card>
            ) : (
              <>
                <Card className="mb-6">
                  <CardHeader>
                    <div className="flex items-center justify-between">
                      <div>
                        <CardTitle>{current.spec?.info?.title ?? "DocTools API"}</CardTitle>
                        <CardDescription>
                          Version <code>{current.version}</code>
                          {current.notes && ` | ${current.notes}`}
                        </CardDescription>
                      </div>
                      <Badge>Live</Badge>
                    </div>
                  </CardHeader>
                  <CardContent className="space-y-3 text-sm">
                    {current.spec?.info?.description && (
                      <p className="text-muted-foreground">{current.spec.info.description}</p>
                    )}
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">Base URL</span>
                      <code className="text-xs bg-muted/50 px-2 py-1 rounded flex-1 truncate">{baseUrl}</code>
                      <Button size="sm" variant="ghost" className="h-7 gap-1 text-xs" onClick={() => copyText(baseUrl, "Base URL copied")}>
                        <Copy className="h-3 w-3" />
                      </Button>
                    </div>
                    <div className="text-xs text-muted-foreground">
                      Auth: send <code className="bg-muted/50 px-1 rounded">Authorization: Bearer YOUR_API_KEY</code> on every request.
                    </div>
                  </CardContent>
                </Card>

                <Card>
                  <CardHeader className="pb-3 gap-3">
                    <div className="flex items-center justify-between gap-4 flex-wrap">
                      <CardTitle className="text-base">Endpoints ({filtered.length}/{endpoints.length})</CardTitle>
                      <Input
                        value={tagFilter}
                        onChange={(e) => setTagFilter(e.target.value)}
                        placeholder="Filter by path, tag, or summary"
                        className="max-w-xs h-8 text-sm"
                      />
                    </div>
                    {allTags.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {allTags.map((t) => (
                          <button
                            key={t}
                            onClick={() => setTagFilter(t === tagFilter ? "" : t)}
                            className={`text-[10px] px-2 py-0.5 rounded border transition ${
                              t === tagFilter ? "bg-primary text-primary-foreground border-primary" : "bg-muted/50 hover:bg-muted"
                            }`}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                    )}
                  </CardHeader>
                  <CardContent>
                    <div className="divide-y">
                      {filtered.map((e, i) => (
                        <EndpointRow key={`${e.method}-${e.path}-${i}`} ep={e} baseUrl={baseUrl} />
                      ))}
                      {filtered.length === 0 && (
                        <p className="text-sm text-muted-foreground py-8 text-center">No endpoints match.</p>
                      )}
                    </div>
                  </CardContent>
                </Card>
              </>
            )}
          </motion.div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
