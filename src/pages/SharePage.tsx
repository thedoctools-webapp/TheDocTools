// Public shared-file landing page. Anonymous visitors open /share/:token and
// can download after entering the optional password.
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

interface FailureCopy {
  title: string;
  message: string;
}

function failureCopy(code: string): FailureCopy {
  switch (code) {
    case "invalid token":
    case "not found":
    case "token required":
      return {
        title: "Shared file not found",
        message: "This shared-file link is invalid or no longer exists. Check the link or ask the file owner for a new one.",
      };
    case "expired":
      return {
        title: "This link has expired",
        message: "The sharing period for this file has ended. Ask the file owner for a new link.",
      };
    case "revoked":
      return {
        title: "This file is no longer shared",
        message: "The file owner has turned off this link. Ask them for a new link if you still need access.",
      };
    case "download limit reached":
      return {
        title: "Download limit reached",
        message: "This link has reached its download limit. Ask the file owner for a new link.",
      };
    case "invalid password":
      return {
        title: "Shared file",
        message: "That password is not correct. Try again.",
      };
    case "file quarantined":
      return {
        title: "This file is unavailable",
        message: "This file cannot be downloaded. Contact the file owner for more information.",
      };
    case "too many requests":
      return {
        title: "Too many attempts",
        message: "Wait a moment before trying again.",
      };
    default:
      return {
        title: "Shared file unavailable",
        message: "The shared file could not be opened. Check your connection and try again.",
      };
  }
}

async function invokeShare(body: { token: string; password: string; mode: "info" | "download" }): Promise<FetchResult> {
  const { data, error } = await supabase.functions.invoke("file-share-download", { body });
  if (!error) return (data ?? {}) as FetchResult;

  // Non-2xx responses carry the access result in the response body. Reading it
  // keeps a missing, expired or revoked share distinct from a network failure.
  const context = "context" in error ? error.context : undefined;
  if (typeof Response !== "undefined" && context instanceof Response) {
    const payload = await context.json().catch(() => null) as FetchResult | null;
    if (payload && typeof payload === "object") return payload;
  }
  return { error: error.message };
}

export default function SharePage() {
  const { token = "" } = useParams();
  const [password, setPassword] = useState("");
  const [needsPassword, setNeedsPassword] = useState(false);
  const [result, setResult] = useState<FetchResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [starting, setStarting] = useState(false);

  const failure = error ? failureCopy(error) : null;

  // The download link lives for seconds, so it is requested when Download is
  // pressed. Opening the page only shows the file's name and size.
  const startDownload = async () => {
    setStarting(true);
    setError(null);
    try {
      const r = await invokeShare({ token, password, mode: "download" });
      if (r.password_required) {
        setNeedsPassword(true);
        setResult(null);
      } else if (r.error) {
        setError(r.error);
        setResult(null);
      } else if (r.download_url) {
        window.location.assign(r.download_url);
      } else {
        setError("download unavailable");
        setResult(null);
      }
    } catch {
      setResult(null);
      setError("request failed");
    } finally {
      setStarting(false);
    }
  };

  const fetchLink = async (pwd?: string) => {
    setLoading(true);
    setError(null);
    setResult(null);
    try {
      const r = await invokeShare({ token, password: pwd ?? password, mode: "info" });
      if (r.password_required) {
        setNeedsPassword(true);
      } else if (r.error) {
        setError(r.error);
      } else if (r.ready) {
        setResult(r);
        setNeedsPassword(false);
      } else {
        setError("invalid response");
      }
    } catch {
      setError("request failed");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setPassword("");
    setNeedsPassword(false);
    void fetchLink("");
    // The token in the URL is the complete lookup key, so direct visits and
    // refreshes always load the share again without storing access locally.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md items-center justify-center p-4">
      <Helmet>
        <title>{failure && error !== "invalid password" ? failure.title : "Shared file"} | DocTools</title>
        <meta name="robots" content="noindex, nofollow" />
      </Helmet>
      <Card className="w-full p-6">
        <h1 className="mb-1 text-xl font-semibold">{failure && error !== "invalid password" ? failure.title : "Shared file"}</h1>
        <p className="mb-4 text-sm text-muted-foreground">A file has been shared with you via DocTools.</p>

        {loading && (
          <div className="flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" /> Loading...
          </div>
        )}

        {!loading && failure && (
          <div role="alert" className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/5 p-3 text-sm text-destructive">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <div>{failure.message}</div>
          </div>
        )}

        {!loading && needsPassword && (
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void fetchLink();
            }}
            className="mt-3 space-y-3"
          >
            <div>
              <Label htmlFor="pwd" className="flex items-center gap-1">
                <Lock className="h-3.5 w-3.5" aria-hidden="true" /> Password required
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
