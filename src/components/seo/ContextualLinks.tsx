/**
 * Wave S5 | Contextual internal links block.
 *
 * Renders a single, registry-driven "related" section for a tool page:
 *   - Related tools (ranked by link-graph score)
 *   - Workflows this tool is part of
 *   - Adjacent category hubs
 *
 * Emits nothing if the tool isn't in the registry, so it drops safely into
 * any existing tool page without special casing. Anchor text is human ("Merge
 * PDF"), not the URL, so it earns anchor-text signal for the target.
 */
import { Link } from "react-router-dom";
import { ArrowUpRight } from "lucide-react";
import { relatedTools, workflowsForTool, adjacentCategories } from "@/seo/linkGraph";
import { CATEGORIES, TOOL_MAP } from "@/seo/registry";
import { url } from "@/seo/urls";

interface Props {
  /** Registry tool id, e.g. "compress-pdf". */
  toolId: string;
  /** Optional title override; defaults to "Related tools". */
  title?: string;
}

export default function ContextualLinks({ toolId, title = "Keep going" }: Props) {
  const tool = TOOL_MAP[toolId];
  if (!tool) return null;

  const category = CATEGORIES.find((c) => c.id === tool.categoryId);
  const related = relatedTools(toolId, 6);
  const workflows = workflowsForTool(toolId);
  const adjacent = category ? adjacentCategories(category.id, 4) : [];

  if (!related.length && !workflows.length && !adjacent.length) return null;

  return (
    <aside className="border-t bg-muted/20">
      <div className="container max-w-5xl py-12">
        <h2 className="font-display text-2xl font-semibold">{title}</h2>

        {related.length > 0 && (
          <section className="mt-6">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Related tools
            </h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {related.map((r) => (
                <li key={r.href}>
                  <Link
                    to={r.href}
                    className="group flex items-center justify-between rounded-lg border bg-card p-3 text-sm transition hover:border-primary/40 hover:bg-accent"
                  >
                    <span className="font-medium group-hover:text-primary">{r.label}</span>
                    <ArrowUpRight className="h-3.5 w-3.5 opacity-60 group-hover:opacity-100" />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {workflows.length > 0 && (
          <section className="mt-8">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Part of these workflows
            </h3>
            <ul className="mt-3 grid gap-2 sm:grid-cols-2">
              {workflows.map((w) => (
                <li key={w.id}>
                  <Link
                    to={url.workflow(w)}
                    className="block rounded-lg border bg-card p-3 text-sm hover:border-primary/40"
                  >
                    <span className="font-medium">{w.name}</span>
                    <p className="mt-0.5 text-xs text-muted-foreground">{w.description}</p>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}

        {adjacent.length > 0 && (
          <section className="mt-8">
            <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
              Explore other categories
            </h3>
            <ul className="mt-3 flex flex-wrap gap-2">
              {adjacent.map((a) => (
                <li key={a.href}>
                  <Link
                    to={a.href}
                    className="inline-flex items-center rounded-full border bg-card px-3 py-1.5 text-xs font-medium hover:border-primary/40 hover:text-primary"
                  >
                    {a.label}
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </aside>
  );
}
