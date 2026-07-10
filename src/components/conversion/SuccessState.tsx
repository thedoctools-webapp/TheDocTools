import { useEffect, useMemo } from "react";
import { Check, Download, Share2, Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { trackFunnel } from "@/lib/funnel";
import SignupNudge from "./SignupNudge";
import { cn } from "@/lib/utils";

/**
 * SuccessState | shared peak-end component for any tool's completion moment.
 *
 * Renders a compact celebration line, a primary Download action, optional
 * Share/Favorite secondaries, and an inline SignupNudge for anonymous users.
 * Fires `success_shown` once on mount and typed funnel events on interaction.
 */
interface Props {
  tool: string;
  category?: string;
  bytesProcessed?: number;
  durationMs?: number;
  onDownload?: () => void;
  onShare?: () => void;
  onFavorite?: () => void;
  className?: string;
}

function formatBytes(n?: number) {
  if (!n || n <= 0) return null;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

export default function SuccessState({
  tool,
  category,
  bytesProcessed,
  durationMs,
  onDownload,
  onShare,
  onFavorite,
  className,
}: Props) {
  useEffect(() => {
    trackFunnel("success_shown", { tool, category, file_bytes: bytesProcessed, duration_ms: durationMs });
    // fire once per mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const summary = useMemo(() => {
    const parts: string[] = [];
    if (durationMs && durationMs > 0) parts.push(`Done in ${(durationMs / 1000).toFixed(1)}s`);
    const b = formatBytes(bytesProcessed);
    if (b) parts.push(`${b} never uploaded`);
    return parts.join(" | ");
  }, [durationMs, bytesProcessed]);

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-success/25 bg-success/5 p-5",
        className
      )}
    >
      <div className="flex items-start gap-3">
        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-success/15 text-success">
          <Check className="h-5 w-5" aria-hidden />
        </div>
        <div className="min-w-0 flex-1">
          <div className="text-sm font-semibold text-foreground">Ready to download</div>
          {summary && (
            <div className="text-xs text-muted-foreground">{summary}</div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap gap-2">
        {onDownload && (
          <Button
            size="sm"
            onClick={() => {
              trackFunnel("download_clicked", { tool, category });
              onDownload();
            }}
          >
            <Download className="mr-1.5 h-4 w-4" /> Download
          </Button>
        )}
        {onShare && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              trackFunnel("share_clicked", { tool, category });
              onShare();
            }}
          >
            <Share2 className="mr-1.5 h-4 w-4" /> Share
          </Button>
        )}
        {onFavorite && (
          <Button
            size="sm"
            variant="outline"
            onClick={() => {
              trackFunnel("favorited", { tool, category });
              onFavorite();
            }}
          >
            <Heart className="mr-1.5 h-4 w-4" /> Favorite
          </Button>
        )}
      </div>

      <SignupNudge tool={tool} />
    </div>
  );
}
