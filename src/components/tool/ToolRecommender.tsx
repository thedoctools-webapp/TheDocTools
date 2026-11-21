import { useState } from "react";
import { Link } from "react-router-dom";
import { Sparkles, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";

interface Recommendation {
  slug: string;
  title: string;
  description: string;
  href: string;
  reason: string;
}

/**
 * Describe-your-task box on the catalog page. Sends the description to the
 * `tool-recommend` function and lists the suggested tools with a short reason.
 */
export default function ToolRecommender({
  query,
  onPick,
}: {
  query?: string;
  onPick?: (value: string) => void;
}) {
  const { user, loading: authLoading } = useAuth();
  const [need, setNeed] = useState(query ?? "");
  const [loading, setLoading] = useState(false);
  const [results, setResults] = useState<Recommendation[]>([]);

  const ask = async () => {
    const value = need.trim();
    if (value.length < 2) return;
    if (!user) {
      toast.info("Sign in to get AI suggestions.");
      return;
    }
    setLoading(true);
    try {
      const { data, error } = await supabase.functions.invoke("tool-recommend", {
        body: { query: value, limit: 4 },
      });
      if (error) throw error;
      const rows: Recommendation[] = data?.recommendations ?? [];
      setResults(rows);
      if (rows.length === 0) toast.info("No close match found | try different wording.");
    } catch (e) {
      toast.error(`Could not get suggestions: ${(e as Error).message}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <section aria-labelledby="ai-recommend" className="rounded-2xl border bg-card p-5 md:p-6">
      <h2 id="ai-recommend" className="font-display text-xl font-semibold text-foreground">
        <Sparkles className="mr-2 inline h-5 w-5 text-primary" aria-hidden="true" />
        Not sure which tool you need?
      </h2>
      <p className="mt-1 text-sm text-muted-foreground">
        Describe what you want to do and get the closest tools from the catalog.
      </p>

      <form
        className="mt-4 flex flex-col gap-2 sm:flex-row"
        onSubmit={(e) => {
          e.preventDefault();
          void ask();
        }}
      >
        <label htmlFor="ai-need" className="sr-only">
          Describe your task
        </label>
        <Input
          id="ai-need"
          value={need}
          onChange={(e) => setNeed(e.target.value)}
          placeholder="e.g. shrink a scanned contract and remove page 3"
          className="h-11"
        />
        <Button type="submit" className="h-11 shrink-0" disabled={authLoading || !user || loading || need.trim().length < 2}>
          {loading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" /> Thinking
            </>
          ) : (
            "Suggest tools"
          )}
        </Button>
      </form>

      {!authLoading && !user && (
        <p className="mt-3 text-sm text-muted-foreground">
          <Link to="/login" className="text-primary underline">Sign in</Link> to get suggestions.
        </p>
      )}

      {results.length > 0 && (
        <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
          {results.map((r) => (
            <li key={r.slug}>
              <Link
                to={r.href}
                onClick={() => onPick?.(r.title)}
                className="flex h-full flex-col rounded-xl border bg-background p-4 transition-colors hover:border-primary/40 hover:bg-accent"
              >
                <span className="text-sm font-semibold text-foreground">{r.title}</span>
                <span className="mt-1 text-xs text-muted-foreground">{r.reason}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
