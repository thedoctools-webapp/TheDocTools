import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Clock, Trash2, ExternalLink, CheckCircle2, XCircle, FileText, History as HistoryIcon } from "lucide-react";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import SEOHead from "@/components/SEOHead";
import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { hydrateJobs, useJobs, clearJobs, deleteJob } from "@/lib/jobStore";
import { SITE_ORIGIN } from "@/lib/seoConfig";
import { toast } from "sonner";

const formatSize = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
};

const formatWhen = (ts: number) => {
  const diff = Date.now() - ts;
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "Just now";
  if (mins < 60) return `${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours} hr ago`;
  const days = Math.floor(hours / 24);
  if (days < 7) return `${days} day${days === 1 ? "" : "s"} ago`;
  return new Date(ts).toLocaleDateString();
};

const History = () => {
  const { jobs, hydrated } = useJobs();

  useEffect(() => {
    hydrateJobs();
  }, []);

  const handleClear = async () => {
    await clearJobs();
    toast.success("History cleared");
  };

  const handleDelete = async (id: string) => {
    await deleteJob(id);
    toast.success("Entry removed");
  };

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SEOHead
        title="History | DocTools"
        description="Your recent tool runs, kept locally in your browser. Nothing is uploaded, nothing is shared."
        canonical={`${SITE_ORIGIN}/history`}
        noindex
      />
      <Header />
      <main id="main" className="flex-1">
        <section className="container max-w-4xl py-10">
          <nav aria-label="Breadcrumb" className="mb-6 text-xs text-muted-foreground">
            <Link to="/" className="hover:text-foreground">Home</Link>
            <span className="mx-1.5">/</span>
            <span className="text-foreground">History</span>
          </nav>

          <header className="mb-8 flex items-start justify-between gap-4">
            <div>
              <h1 className="flex items-center gap-3 font-display text-3xl font-bold tracking-tight text-foreground sm:text-4xl">
                <HistoryIcon className="h-7 w-7 text-primary" aria-hidden="true" />
                History
              </h1>
              <p className="mt-2 text-muted-foreground">
                The last {jobs.length > 0 ? jobs.length : "few"} tool runs on this device. Stored locally in your browser, never on our servers.
              </p>
            </div>
            {jobs.length > 0 && (
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button variant="outline" size="sm" className="gap-2">
                    <Trash2 className="h-4 w-4" /> Clear all
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Clear all history?</AlertDialogTitle>
                    <AlertDialogDescription>
                      This removes {jobs.length} entr{jobs.length === 1 ? "y" : "ies"} from this device. The action cannot be undone.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction onClick={handleClear}>Clear history</AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            )}
          </header>

          {!hydrated ? (
            <p className="text-sm text-muted-foreground">Loading…</p>
          ) : jobs.length === 0 ? (
            <div className="rounded-2xl border border-dashed p-12 text-center">
              <Clock className="mx-auto h-10 w-10 text-muted-foreground/60" aria-hidden="true" />
              <h2 className="mt-4 font-display text-lg font-semibold text-foreground">No history yet</h2>
              <p className="mx-auto mt-1 max-w-md text-sm text-muted-foreground">
                Once you complete a tool run, it will appear here so you can jump back to it. Nothing is synced or uploaded.
              </p>
              <Button asChild className="mt-6">
                <Link to="/tools">Browse all tools</Link>
              </Button>
            </div>
          ) : (
            <ul className="divide-y rounded-2xl border bg-card">
              {jobs.map((j) => (
                <li key={j.id} className="flex items-start gap-4 p-4">
                  <div className="mt-0.5 shrink-0">
                    {j.status === "succeeded" ? (
                      <CheckCircle2 className="h-5 w-5 text-tool-compress" aria-label="Succeeded" />
                    ) : (
                      <XCircle className="h-5 w-5 text-destructive" aria-label="Failed" />
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
                      <Link
                        to={j.toolHref}
                        className="font-semibold text-foreground hover:text-primary hover:underline"
                      >
                        {j.tool}
                      </Link>
                      <span className="text-xs text-muted-foreground">{formatWhen(j.createdAt)}</span>
                    </div>
                    <p className="mt-1 flex items-center gap-1.5 text-sm text-muted-foreground">
                      <FileText className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="truncate">
                        {j.outputName}
                        {j.outputCount > 1 ? ` (+${j.outputCount - 1} more)` : ""}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatSize(j.outputSize)}</span>
                    </p>
                    {j.errorMessage && (
                      <p className="mt-1 text-xs text-destructive">{j.errorMessage}</p>
                    )}
                  </div>
                  <div className="flex shrink-0 items-center gap-1">
                    <Button asChild variant="ghost" size="sm" className="gap-1.5">
                      <Link to={j.toolHref} aria-label={`Open ${j.tool} again`}>
                        <ExternalLink className="h-3.5 w-3.5" /> Run again
                      </Link>
                    </Button>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={() => handleDelete(j.id)}
                      aria-label={`Remove ${j.tool} entry`}
                    >
                      <Trash2 className="h-4 w-4" />
                    </Button>
                  </div>
                </li>
              ))}
            </ul>
          )}

          <p className="mt-6 text-xs text-muted-foreground">
            History is stored in your browser (IndexedDB). Clearing site data or using a different device or browser will start a new history.
          </p>
        </section>
      </main>
      <Footer />
    </div>
  );
};

export default History;
