import { FileText } from "lucide-react";
import { useState } from "react";
import ToolPageLayout from "@/components/ToolPageLayout";
import { Textarea } from "@/components/ui/textarea";
import FAQSection from "@/components/FAQSection";
import RelatedToolsGrid from "@/components/RelatedToolsGrid";

const md = (src: string) => {
  const h = src
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;")
    .replace(/^### (.*)$/gm, '<h3 class="text-lg font-semibold mt-3">$1</h3>')
    .replace(/^## (.*)$/gm, '<h2 class="text-xl font-bold mt-4">$1</h2>')
    .replace(/^# (.*)$/gm, '<h1 class="text-2xl font-bold mt-4 mb-2">$1</h1>')
    .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(.+?)\*/g, "<em>$1</em>")
    .replace(/`([^`]+)`/g, '<code class="bg-muted px-1.5 py-0.5 rounded text-sm">$1</code>')
    .replace(/```([\s\S]*?)```/g, '<pre class="bg-muted p-3 rounded-lg overflow-auto my-2"><code>$1</code></pre>')
    // Only web, email and in-page links become links; anything else (such as javascript:) stays as typed.
    .replace(/\[(.+?)\]\((.+?)\)/g, (whole: string, label: string, href: string) => /^(?:https?:\/\/|mailto:|\/|#)/i.test(href.trim())
      ? `<a href="${href.trim()}" class="text-primary underline" target="_blank" rel="noopener noreferrer">${label}</a>`
      : whole)
    .replace(/^- (.+)$/gm, '<li class="ml-5 list-disc">$1</li>')
    .replace(/^\d+\. (.+)$/gm, '<li class="ml-5 list-decimal">$1</li>')
    .replace(/^> (.+)$/gm, '<blockquote class="border-l-4 border-primary/40 pl-3 my-2 italic text-muted-foreground">$1</blockquote>')
    .replace(/^---$/gm, '<hr class="my-4" />')
    .replace(/\n\n/g, '<p class="my-2"></p>')
    .replace(/\n/g, "<br/>");
  return h;
};

const MarkdownPreview = () => {
  const [text, setText] = useState("# Hello Markdown\n\n**Bold** and *italic* text.\n\n- Item one\n- Item two\n\n`inline code` and links: [Lovable](https://lovable.dev)\n\n> A blockquote");

  return (
    <ToolPageLayout title="Markdown Live Preview" description="Write Markdown and see the rendered result instantly" icon={FileText} colorClass="bg-role-productivity">
      <div className="space-y-4 py-6">
        <div className="grid md:grid-cols-2 gap-4">
          <div>
            <label className="text-sm font-medium mb-2 block">Markdown</label>
            <Textarea value={text} onChange={(e) => setText(e.target.value)} rows={20} className="font-mono text-sm" />
          </div>
          <div>
            <label className="text-sm font-medium mb-2 block">Preview</label>
            <div className="border rounded-lg p-4 min-h-[420px] bg-card prose prose-sm max-w-none dark:prose-invert" dangerouslySetInnerHTML={{ __html: md(text) }} />
          </div>
        </div>
      </div>
      <FAQSection toolName="Markdown Live Preview" />
      <RelatedToolsGrid currentToolHref="/markdown-preview" />
    </ToolPageLayout>
  );
};
export default MarkdownPreview;
