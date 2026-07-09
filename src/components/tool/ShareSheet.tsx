// Wave J - Share sheet primitive. Every tool that produces a shareable
// artifact (permalink, embed URL, transient result) can drop this in to
// get copy-to-clipboard + native share + open-in-new-tab affordances with
// consistent copy and toasts.
import * as React from "react";
import { Check, Copy, ExternalLink, Share2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { notify } from "@/lib/notify";

interface ShareSheetProps {
  url: string;
  title?: string;
  description?: string;
  className?: string;
}

export function ShareSheet({ url, title, description, className }: ShareSheetProps) {
  const [copied, setCopied] = React.useState(false);
  const nativeShare = typeof navigator !== "undefined" && typeof navigator.share === "function";

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      notify.success("Link copied");
      setTimeout(() => setCopied(false), 1500);
    } catch {
      notify.danger("Could not copy link");
    }
  };

  const handleShare = async () => {
    try {
      await navigator.share({ title, text: description, url });
    } catch {
      /* user cancelled */
    }
  };

  return (
    <div className={cn("space-y-2 rounded-lg border bg-card p-4", className)}>
      {title ? <p className="text-sm font-medium text-foreground">{title}</p> : null}
      {description ? <p className="text-xs text-muted-foreground">{description}</p> : null}
      <div className="flex items-center gap-2">
        <Input readOnly value={url} onFocus={(e) => e.currentTarget.select()} className="font-mono text-xs" aria-label="Shareable link" />
        <Button onClick={handleCopy} variant="secondary" size="sm" className="gap-1.5 shrink-0">
          {copied ? <Check className="h-4 w-4" /> : <Copy className="h-4 w-4" />}
          {copied ? "Copied" : "Copy"}
        </Button>
      </div>
      <div className="flex flex-wrap items-center gap-2">
        <Button asChild variant="ghost" size="sm" className="gap-1.5">
          <a href={url} target="_blank" rel="noopener noreferrer">
            <ExternalLink className="h-4 w-4" /> Open
          </a>
        </Button>
        {nativeShare ? (
          <Button onClick={handleShare} variant="ghost" size="sm" className="gap-1.5">
            <Share2 className="h-4 w-4" /> Share...
          </Button>
        ) : null}
      </div>
    </div>
  );
}
