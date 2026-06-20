import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Search, FileText, BookOpen, Shield, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { Link } from "react-router-dom";
import { useState } from "react";

const quickStart = [
  { step: "1", title: "Pick a tool", body: "Open any of the 380+ tools from the All Tools menu or search bar." },
  { step: "2", title: "Upload your file", body: "Drag & drop or click to browse. Files never leave your browser." },
  { step: "3", title: "Process instantly", body: "Tools run on-device in WebAssembly. No server round-trips." },
  { step: "4", title: "Download the result", body: "Save the processed file locally. Nothing is stored on our end." },
];

const popularGuides = [
  { name: "Merge PDF", href: "/merge-pdf" },
  { name: "Split PDF", href: "/split-pdf" },
  { name: "Compress PDF", href: "/compress-pdf" },
  { name: "PDF to Word", href: "/pdf-to-word" },
  { name: "Image Compressor", href: "/image-compressor" },
  { name: "Remove Background", href: "/remove-background" },
];

const securityLinks = [
  { name: "Security overview", href: "/security" },
  { name: "Privacy policy", href: "/privacy" },
  { name: "GDPR compliance", href: "/gdpr" },
  { name: "Cookie policy", href: "/cookies" },
];

const Docs = () => {
  const [searchQuery, setSearchQuery] = useState("");
  const q = searchQuery.toLowerCase();

  const showQuickStart = !q || "getting started quick start upload process download".includes(q);
  const filteredGuides = popularGuides.filter((g) => g.name.toLowerCase().includes(q));
  const showSecurity = !q || "security privacy gdpr cookie data encryption".includes(q);

  return (
    <div className="flex min-h-screen flex-col bg-background">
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
            <div className="relative mt-8 max-w-md mx-auto">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                placeholder="Search documentation..."
                className="pl-10"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
            </div>
          </motion.div>

          <div className="space-y-8">
            {showQuickStart && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2">
                      <BookOpen className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Getting started</CardTitle>
                      <CardDescription>Four steps to your first processed file.</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ol className="grid gap-4 sm:grid-cols-2">
                    {quickStart.map((s) => (
                      <li key={s.step} className="flex gap-3 rounded-lg border bg-card/50 p-4">
                        <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-primary text-xs font-semibold text-primary-foreground">
                          {s.step}
                        </span>
                        <div>
                          <p className="text-sm font-medium text-foreground">{s.title}</p>
                          <p className="mt-1 text-xs text-muted-foreground">{s.body}</p>
                        </div>
                      </li>
                    ))}
                  </ol>
                </CardContent>
              </Card>
            )}

            {filteredGuides.length > 0 && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2">
                      <FileText className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Popular tool guides</CardTitle>
                      <CardDescription>Step-by-step instructions for the most-used tools.</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {filteredGuides.map((g) => (
                      <li key={g.href}>
                        <Link
                          to={g.href}
                          className="group flex items-center justify-between rounded-lg border bg-card/50 px-3 py-2.5 text-sm text-foreground transition-colors hover:border-primary/40"
                        >
                          {g.name}
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link
                    to="/#tools"
                    className="mt-4 inline-flex items-center gap-1 text-sm font-medium text-primary hover:underline"
                  >
                    Browse all tools <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </CardContent>
              </Card>
            )}

            {showSecurity && (
              <Card>
                <CardHeader>
                  <div className="flex items-center gap-3">
                    <div className="rounded-lg bg-primary/10 p-2">
                      <Shield className="h-5 w-5 text-primary" />
                    </div>
                    <div>
                      <CardTitle className="text-lg">Security & privacy</CardTitle>
                      <CardDescription>How we keep your files private.</CardDescription>
                    </div>
                  </div>
                </CardHeader>
                <CardContent>
                  <ul className="grid gap-2 sm:grid-cols-2">
                    {securityLinks.map((l) => (
                      <li key={l.href}>
                        <Link
                          to={l.href}
                          className="group flex items-center justify-between rounded-lg border bg-card/50 px-3 py-2.5 text-sm text-foreground transition-colors hover:border-primary/40"
                        >
                          {l.name}
                          <ArrowRight className="h-3.5 w-3.5 text-muted-foreground transition-transform group-hover:translate-x-0.5" />
                        </Link>
                      </li>
                    ))}
                  </ul>
                </CardContent>
              </Card>
            )}

            {!showQuickStart && filteredGuides.length === 0 && !showSecurity && (
              <p className="text-center text-sm text-muted-foreground">No results for "{searchQuery}".</p>
            )}
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
};

export default Docs;
