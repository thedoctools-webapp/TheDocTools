import { Eye } from "lucide-react";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import TextToolShell from "../text/TextToolShell";
import { countGraphemes } from "../shared/textStats";
import config from "./tool.config";
import { DEFAULT_SERP_OPTIONS, displayAddress, type SerpOptions } from "./engine";

function addressLine(url: string): string {
  try { return displayAddress(url); } catch { return ""; }
}

export default function SerpPreviewTool() {
  return (
    <TextToolShell<SerpOptions>
      config={config}
      icon={Eye}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SERP_OPTIONS}
      actionLabel="Build preview"
      safetyNotice="An approximate preview. Search engines cut text by its width on screen and often rewrite titles and descriptions."
      safetyNoticeTone="info"
      renderCustomInput={(options, setOptions) => (
        <div className="space-y-4">
          <div className="space-y-1">
            <Label htmlFor="serp-title">Page title <span className="text-muted-foreground">({countGraphemes(options.title.trim())} characters)</span></Label>
            <Input id="serp-title" className="h-11" placeholder="Free PDF Tools | DocTools" value={options.title} onChange={(event) => setOptions({ ...options, title: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="serp-url">Page address</Label>
            <Input id="serp-url" type="url" inputMode="url" className="h-11 font-mono" spellCheck={false} placeholder="https://example.com/pdf-tools" value={options.url} onChange={(event) => setOptions({ ...options, url: event.target.value })} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="serp-description">Description <span className="text-muted-foreground">({countGraphemes(options.description.trim())} characters)</span></Label>
            <Textarea id="serp-description" rows={3} placeholder="What the page offers, in a sentence or two." value={options.description} onChange={(event) => setOptions({ ...options, description: event.target.value })} />
          </div>
          {options.title.trim() !== "" && (
            <div className="max-w-[600px] space-y-1 rounded-md border border-border bg-card p-4" aria-label="Approximate search result preview">
              <p className="truncate text-xs text-muted-foreground">{addressLine(options.url) || "Type a full address starting with https://"}</p>
              <p className="truncate text-lg font-medium text-primary">{options.title.trim()}</p>
              <p className="line-clamp-2 text-sm text-muted-foreground">{options.description.trim()}</p>
            </div>
          )}
        </div>
      )}
      specs={{ input: "Title, address and description", output: "Preview summary", maxSize: "1 MB" }}
    />
  );
}
