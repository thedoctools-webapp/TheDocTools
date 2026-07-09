// Public developer portal. Reads the current OpenAPI spec from openapi_specs
// and renders it lightly. Also exposes a JSON endpoint for download.
import { useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { motion } from "framer-motion";
import { Code2, Download, ExternalLink } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import PageSkeleton from "@/components/PageSkeleton";
import { supabase } from "@/integrations/supabase/client";

interface Spec {
  id: string;
  version: string;
  spec: any;
  notes: string | null;
  is_current: boolean;
  updated_at: string;
}

const METHOD_COLORS: Record<string, string> = {
  get: "bg-blue-500/10 text-blue-600 dark:text-blue-400 border-blue-500/20",
  post: "bg-green-500/10 text-green-600 dark:text-green-400 border-green-500/20",
  put: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  patch: "bg-amber-500/10 text-amber-600 dark:text-amber-400 border-amber-500/20",
  delete: "bg-red-500/10 text-red-600 dark:text-red-400 border-red-500/20",
};

export default function Developers() {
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

  const endpoints = useMemo(() => {
    const paths = current?.spec?.paths ?? {};
    const out: Array<{ path: string; method: string; summary?: string; tags?: string[] }> = [];
    for (const [path, ops] of Object.entries<any>(paths)) {
      for (const [method, op] of Object.entries<any>(ops ?? {})) {
        if (!["get", "post", "put", "patch", "delete"].includes(method)) continue;
        out.push({ path, method, summary: op?.summary, tags: op?.tags });
      }
    }
    return out.sort((a, b) => a.path.localeCompare(b.path));
  }, [current]);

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
                  {current.spec?.info?.description && (
                    <CardContent className="text-sm text-muted-foreground">
                      {current.spec.info.description}
                    </CardContent>
                  )}
                </Card>

                <Card>
                  <CardHeader className="pb-3">
                    <CardTitle className="text-base">Endpoints ({endpoints.length})</CardTitle>
                  </CardHeader>
                  <CardContent>
                    <ul className="divide-y">
                      {endpoints.map((e, i) => (
                        <li key={i} className="py-2.5 flex items-center gap-3">
                          <span className={`text-[10px] font-bold uppercase px-2 py-1 rounded border ${METHOD_COLORS[e.method] ?? ""}`}>
                            {e.method}
                          </span>
                          <code className="text-sm">{e.path}</code>
                          {e.summary && <span className="text-xs text-muted-foreground truncate">| {e.summary}</span>}
                          {e.tags && e.tags.length > 0 && (
                            <div className="ml-auto flex gap-1">
                              {e.tags.slice(0, 2).map((t) => <Badge key={t} variant="outline" className="text-[10px]">{t}</Badge>)}
                            </div>
                          )}
                        </li>
                      ))}
                    </ul>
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
