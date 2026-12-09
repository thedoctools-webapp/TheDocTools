import { Globe } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_SITEMAP_OPTIONS, type SitemapOptions } from "./engine";

export default function HtmlSitemapGeneratorTool() {
  return (
    <TextToolShell<SitemapOptions>
      config={config}
      icon={Globe}
      colorClass="bg-role-productivity"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_SITEMAP_OPTIONS}
      actionLabel="Generate sitemap"
      renderOptions={(options, setOptions) => (
        <div className="flex flex-wrap items-end gap-4">
          <div className="space-y-1">
            <Label htmlFor="sitemap-title">Page heading</Label>
            <Input id="sitemap-title" className="h-11 w-64" value={options.title} onChange={(event) => setOptions({ ...options, title: event.target.value })} />
          </div>
          <CheckOption label="Skip repeated addresses" checked={options.skipRepeats} onChange={(skipRepeats) => setOptions({ ...options, skipRepeats })} />
        </div>
      )}
      specs={{ input: "One web address per line", output: "HTML page", maxSize: "1 MB" }}
    />
  );
}
