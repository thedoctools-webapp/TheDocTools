// Public share landing page. Anonymous users land at /s/:token and can download
// the shared file after entering the optional password.
import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Card } from "@/components/ui/card";
import { Download, Loader2, Lock, ShieldAlert } from "lucide-react";
import { Helmet } from "react-helmet-async";

interface FetchResult {
  ready?: boolean;
  download_url?: string;
  filename?: string;
  size_bytes?: number;
  mime_type?: string;
  password_required?: boolean;
  error?: string;
}

export default function SharePage() {
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [result, setResult] = useState<FetchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [starting, setStarting] = useState(false);

  // The download link lives for seconds, so it is requested when Download is
  // pressed. Opening the page only shows the file's name and size.
  const startDownload = async () => {
    setStarting(true);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke("file-share-download", {
        body: { token, password, mode: "download" },
      });
      if (error) throw new Error(error.message);
      const r = data as FetchResult;
      if (!r.download_url) throw new Error(r.error ?? "The file is no longer available.");
      window.location.assign(r.download_url);
    } catch (e) {
      setResult(null);
      setError((e as Error).message);
    } finally {
      setStarting(false);
    }
  };

  const fetchLink = async (pwd?: string) => {
    setLoading(true);
    setError(null);
    try {
      const { data, error } = await supabase.functions.invoke("file-share-download", {
        body: { token, password: pwd ?? password, mode: "info" },
      });
      if (error) throw new Error(error.message);
      const r = data as FetchResult;
      if (r.password_required) {
        setNeedsPassword(true);
        setResult(null);
      } else if (r.error) {
        setError(r.error);
      } else {
        setResult(r);
        setNeedsPassword(false);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchLink();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center p-4">
      <Helmet>
        <title>Shared file | DocTools</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Card className="w-full p-6">
        <h1 className="mb-1 text-xl font-semibold">Shared file</h1>
        <p className="mb-4 text-sm text-muted-foreground">A file has been shared with you via DocTools.</p>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Loading...
          </div>
        )}

        {!loading && error && (
          <div className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <ShieldAlert className="mt-0.5 h-4 w-4" />
            <div>{error}</div>
          </div>
        )}

        {!loading && needsPassword && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              fetchLink();
            }}
            className="space-y-3"
          >
            <div>
              <Label htmlFor="pwd" className="flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" /> Password required
              </Label>
              <Input id="pwd" type="password" value={password} onChange={(e) => setPassword(e.target.value)} autoFocus />
            </div>
            <Button type="submit" className="w-full">Unlock</Button>
          </form>
        )}

        {!loading && result?.ready && (
          <div className="space-y-3">
            <div className="rounded-md border border-border bg-muted/30 p-3 text-sm">
              <div className="font-medium">{result.filename}</div>
              <div className="text-xs text-muted-foreground">
                {result.mime_type} | {((result.size_bytes ?? 0) / 1024 / 1024).toFixed(2)} MB
              </div>
            </div>
            <Button className="w-full" onClick={startDownload} disabled={starting}>
              {starting ? (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Download className="mr-2 h-4 w-4" aria-hidden="true" />
              )}
              Download
            </Button>
          </div>
        )}
      </Card>
    </main>
  );
}
