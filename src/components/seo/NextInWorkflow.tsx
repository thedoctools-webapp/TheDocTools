/**
 * Wave S5 | "Next step" nudge for tools that participate in a workflow.
 *
 * Renders one card per workflow, pointing at the tool that comes after the
 * current one. Concrete CTA that both users and AI answer engines can follow.
 */
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { nextStepsAfter } from "@/seo/linkGraph";
import { CATEGORIES } from "@/seo/registry";
import { url } from "@/seo/urls";

export default function NextInWorkflow({ toolId }: { toolId: string }) {
  const steps = nextStepsAfter(toolId);
  if (!steps.length) return null;

  return (
    <section className="container max-w-5xl py-8">
      <h2 className="font-display text-xl font-semibold">Next in your workflow</h2>
      <ul className="mt-4 grid gap-3 sm:grid-cols-2">
        {steps.map(({ workflow, next }) => {
          const cat = CATEGORIES.find((c) => c.id === next.categoryId);
          const href = cat ? url.tool(cat, next) : url.toolFlat(next);
          return (
            <li key={workflow.id}>
              <Link
                to={href}
                className="group flex items-start justify-between gap-3 rounded-xl border bg-card p-4 transition hover:border-primary/40 hover:bg-accent"
              >
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wide text-muted-foreground">
                    {workflow.name}
                  </p>
                  <p className="mt-1 font-semibold group-hover:text-primary">{next.name}</p>
                </div>
                <ArrowRight className="mt-1 h-4 w-4 shrink-0 opacity-60 group-hover:opacity-100" />
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
