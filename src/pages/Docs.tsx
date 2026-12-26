import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, BookOpen, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Link, useSearchParams } from "react-router-dom";
import { useMemo, useState } from "react";
import { useDocSpace } from "@/hooks/useDocs";
import { Skeleton } from "@/components/ui/skeleton";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import { docVersions, getDocVersion } from "@/lib/docVersions";
import SEOHead from "@/components/SEOHead";
import { getPageSEO, SITE_ORIGIN } from "@/lib/seoConfig";

const Docs = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const [params, setParams] = useSearchParams();
  const version = getDocVersion(params.get("v"));
  const isArchived = version.status === "archived";
  const { sections, loading, error } = useDocSpace("help");
  const seo = getPageSEO("/docs");
  const q = searchQuery.toLowerCase().trim();

  const filtered = useMemo(() => {
    if (!q) return sections;
    return sections
      .map((s) => ({
        ...s,
        pages: s.pages.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            (p.excerpt ?? "").toLowerCase().includes(q) ||
            s.name.toLowerCase().includes(q)
        ),
      }))
      .filter((s) => s.pages.length > 0);
  }, [sections, q]);

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead title={seo.title} description={seo.description} canonical={`${SITE_ORIGIN}/docs`} noindex={isArchived} />
      <Header />
      <main className="flex-1 py-12">
        <div className="container max-w-5xl">
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-center mb-12"
          >
            <h1 className="font-display text-4xl font-bold text-foreground sm:text-5xl">
              Documentation
            </h1>
            <p className="mt-4 text-lg text-muted-foreground">
              Everything you need to know about using DocTools.
            </p>
            <div className="mt-8 flex flex-col items-center gap-3 sm:flex-row sm:justify-center">
              <div className="relative w-full max-w-md">
                <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  placeholder="Search documentation..."
                  className="pl-10"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>
              <Select
                value={version.id}
                onValueChange={(v) => {
                  const next = new URLSearchParams(params);
                  if (v === "v2026") next.delete("v");
                  else next.set("v", v);
                  setParams(next, { replace: true });
                }}
              >
                <SelectTrigger className="w-40" aria-label="Documentation version">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {docVersions.map((v) => (
                    <SelectItem key={v.id} value={v.id}>{v.label}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {isArchived && (
              <div className="mt-4 flex justify-center">
                <Badge variant="secondary" className="bg-warning-subtle text-warning">
                  Viewing archived {version.label} | <Link to="/docs" className="underline">switch to current</Link>
                </Badge>
              </div>
            )}
          </motion.div>

          <div className="space-y-8">
            {isArchived ? (
              <p className="text-center text-sm text-muted-foreground">
                Archived documentation for {version.label} is not indexed. Please refer to the current release for up-to-date guidance.
              </p>
            ) : error ? (
              <p role="alert" className="text-center text-sm text-destructive">Documentation could not be loaded. Please try again.</p>
            ) : loading ? (
              Array.from({ length: 3 }).map((_, i) => (
                <Skeleton key={i} className="h-56 w-full" />
              ))
            ) : filtered.length === 0 ? (
              <p className="text-center text-sm text-muted-foreground">
                No results for "{searchQuery}".
              </p>
            ) : (
              filtered.map((section) => (
                <Card key={section.id}>
                  <CardHeader>
                    <div className="flex items-center gap-3">
                      <div className="rounded-lg bg-primary/10 p-2">
                        <BookOpen className="h-5 w-5 text-primary" />
                      </div>
                      <div>
                        <CardTitle className="text-lg">{section.name}</CardTitle>
                        {section.description && (
                          <CardDescription>{section.description}</CardDescription>
                        )}
                      </div>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <ul className="grid gap-2 sm:grid-cols-2">
                      {section.pages.map((page) => (
                        <li key={page.id}>
                          <Link
                            to={`/docs/${section.slug}/${page.slug}`}
                            className="group flex items-center justify-between rounded-lg border bg-card/50 px-3 py-2.5 text-sm text-foreground transition-colors hover:border-primary/40"
                          >
                            <span className="truncate">{page.title}</span>
                            <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                          </Link>
                        </li>
                      ))}
                    </ul>
                  </CardContent>
                </Card>
              ))
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Docs;
