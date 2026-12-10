import { useEffect, useState } from "react";
import { FileText } from "lucide-react";
import TextToolShell from "../text/TextToolShell";
import { CheckOption } from "../shared/TextOptionControls";
import config from "./tool.config";
import { DEFAULT_OPTIONS, type MarkdownPreviewOptions, type PreviewPart } from "./engine";

// Plain element styles for the rendered text: the cleaned HTML carries no classes of its own.
const RENDERED = "space-y-3 text-sm leading-6 text-foreground break-words [&_h1]:text-2xl [&_h1]:font-bold [&_h2]:text-xl [&_h2]:font-bold [&_h3]:text-lg [&_h3]:font-semibold [&_h4]:font-semibold [&_a]:text-primary [&_a]:underline [&_ul]:list-disc [&_ul]:pl-6 [&_ol]:list-decimal [&_ol]:pl-6 [&_blockquote]:border-l-4 [&_blockquote]:border-border [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded [&_code]:bg-muted [&_code]:px-1 [&_code]:font-mono [&_code]:text-xs [&_pre]:overflow-auto [&_pre]:rounded-md [&_pre]:bg-muted [&_pre]:p-3 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:block [&_table]:max-w-full [&_table]:overflow-auto [&_th]:border [&_th]:border-border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_td]:border [&_td]:border-border [&_td]:px-2 [&_td]:py-1 [&_hr]:border-border [&_img]:max-w-full [&_[data-held-picture]]:rounded [&_[data-held-picture]]:border [&_[data-held-picture]]:border-border [&_[data-held-picture]]:px-1 [&_[data-held-picture]]:text-muted-foreground";

/** The Markdown rendered below the text box, following the text a moment after typing stops. */
function LivePreview({ markdown, options }: { markdown: string; options: MarkdownPreviewOptions }) {
  const [part, setPart] = useState<PreviewPart | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!markdown.trim()) { setPart(null); setFailed(false); return; }
    let live = true;
    const timer = window.setTimeout(() => {
      import("./engine")
        .then((engine) => engine.previewHtml(markdown, options))
        .then((next) => { if (live) { setPart(next); setFailed(false); } })
        .catch(() => { if (live) setFailed(true); });
    }, 150);
    return () => { live = false; window.clearTimeout(timer); };
  }, [markdown, options]);
  return (
    <section aria-label="Preview" className="space-y-2">
      <h2 className="text-sm font-medium text-foreground">Preview</h2>
      <div className="min-h-24 rounded-md border border-border bg-card p-4">
        {failed
          ? <p role="alert" className="text-sm text-destructive">This Markdown could not be shown.</p>
          : part
            ? <div className={RENDERED} data-testid="markdown-rendered" dangerouslySetInnerHTML={{ __html: part.html }} />
            : <p className="text-sm text-muted-foreground">Your rendered Markdown appears here.</p>}
      </div>
      {part && part.picturesHeldBack > 0 && (
        <p className="text-xs text-muted-foreground">{part.picturesHeldBack === 1 ? "1 picture from another site is" : `${part.picturesHeldBack} pictures from other sites are`} not loaded here, so nothing is requested from that site. The saved page keeps them.</p>
      )}
    </section>
  );
}

export default function MarkdownPreviewTool() {
  return (
    <TextToolShell<MarkdownPreviewOptions>
      config={config}
      icon={FileText}
      colorClass="bg-role-text"
      loadEngine={() => import("./engine")}
      defaultOptions={DEFAULT_OPTIONS}
      actionLabel="Build web page"
      renderOptions={(options, setOptions) => (
        <CheckOption label="Turn every single line break into a new line" checked={options.lineBreaks} onChange={(lineBreaks) => setOptions({ ...options, lineBreaks })} />
      )}
      renderInputFeedback={(input, options) => <LivePreview markdown={input} options={options} />}
      specs={{ input: "Markdown", output: "Preview and web page" }}
    />
  );
}
