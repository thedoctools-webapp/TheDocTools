import { ReactNode, useMemo } from "react";
import { Link } from "react-router-dom";
import { useIsMobile } from "@/hooks/use-mobile";
import { ArrowRight, ShieldCheck, LucideIcon } from "lucide-react";
import ToolPageLayout from "./ToolPageLayout";
import ToolFeedback from "./ToolFeedback";
import ToolAvailabilityGate from "./ToolAvailabilityGate";
import { categories, ToolDef } from "@/lib/toolCategories";
import { cn } from "@/lib/utils";

interface ToolSpecs {
  /** e.g. "PDF" or "JPG, PNG, WebP" */
  input?: string;
  /** e.g. "PDF" */
  output?: string;
  /** e.g. "100 MB" */
  maxSize?: string;
  /** e.g. "20 files" */
  batch?: string;
}

interface ToolPageShellProps {
  title: string;
  description: string;
  icon: LucideIcon;
  colorClass: string;
  /** Spec strip rendered under the tool title. All fields optional. */
  specs?: ToolSpecs;
  /** Explicit next-step tool slugs; falls back to same-category siblings. */
  nextTools?: string[];
  /** Keeps focused converters short while retaining their single related-tools list. */
  compactPage?: boolean;
  children: ReactNode;
}

/**
 * Standardized tool page frame. Extends ToolPageLayout with:
 * - A "specification strip" (input · output · max size · runs locally)
 *   so users learn the tool's contract before uploading anything.
 * - A "What's next?" rail of related tools to keep users in flow.
 *
 * Adopt page-by-page; ToolPageLayout stays valid for pages not yet migrated.
 */
const ToolPageShell = ({
  title,
  description,
  icon,
  colorClass,
  specs,
  nextTools,
  compactPage = false,
  children,
}: ToolPageShellProps) => {
  const suggestions = useMemo(() => resolveNextTools(title, nextTools), [title, nextTools]);

  const specItems: { label: string; value: string }[] = [];
  if (specs?.input) specItems.push({ label: "Input", value: specs.input });
  if (specs?.output) specItems.push({ label: "Output", value: specs.output });
  if (specs?.maxSize) specItems.push({ label: "Max size", value: specs.maxSize });
  if (specs?.batch) specItems.push({ label: "Batch", value: specs.batch });

  const isMobile = useIsMobile();
  return (
    <ToolPageLayout title={title} description={description} icon={icon} colorClass={colorClass} compactPage={compactPage}>
      {specItems.length > 0 && (
        <dl className="mb-6 flex flex-wrap items-center gap-x-6 gap-y-2 rounded-xl border bg-muted/30 px-4 py-3 text-xs">
          {specItems.map((s) => (
            <div key={s.label} className="flex items-baseline gap-1.5">
              <dt className="font-medium uppercase tracking-wide text-muted-foreground">{s.label}</dt>
              <dd className="font-semibold text-foreground">{s.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <ToolAvailabilityGate>{children}</ToolAvailabilityGate>

      {!compactPage && <ToolFeedback />}



      {!compactPage && suggestions.length > 0 && (
        <details key={isMobile ? "m" : "d"} open={!isMobile} aria-labelledby="next-tools" className="group mt-12 border-t pt-8">
          <summary className="flex min-h-[44px] cursor-pointer list-none items-center justify-between">
            <h2 id="next-tools" className="font-display text-sm font-semibold uppercase tracking-wide text-muted-foreground">
              What&rsquo;s next?
            </h2>
            <span aria-hidden="true" className="text-muted-foreground transition-transform group-open:rotate-180">&#9662;</span>
          </summary>
          <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {suggestions.map((t) => {
              const Icon = t.icon;
              return (
                <li key={t.href}>
                  <Link
                    to={t.href}
                    className="group flex h-full items-start gap-3 rounded-xl border bg-card p-3 transition-colors hover:border-primary/40 hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        t.colorClass
                      )}
                      aria-hidden="true"
                    >
                      <Icon className="h-4 w-4 text-primary-foreground" strokeWidth={1.8} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-semibold text-foreground group-hover:text-primary">
                          {t.title}
                        </span>
                        <ArrowRight className="h-3.5 w-3.5 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden="true" />
                      </span>
                      <span className="mt-0.5 line-clamp-1 block text-xs text-muted-foreground">
                        {t.description}
                      </span>
                    </span>
                  </Link>
                </li>
              );
            })}
          </ul>
        </details>
      )}
    </ToolPageLayout>
  );
};

// Resolve up to 3 sibling tools. Explicit list wins; otherwise pick the
// next tools in the same category (skipping self).
function resolveNextTools(currentTitle: string, explicit?: string[]): ToolDef[] {
  const bySlug = new Map<string, ToolDef>();
  for (const c of categories) for (const t of c.tools) bySlug.set(t.href, t);

  if (explicit && explicit.length > 0) {
    return explicit
      .map((href) => bySlug.get(href.startsWith("/") ? href : `/${href}`))
      .filter((t): t is ToolDef => Boolean(t))
      .slice(0, 3);
  }

  const cat = categories.find((c) => c.tools.some((t) => t.title === currentTitle));
  if (!cat) return [];
  const siblings = cat.tools.filter((t) => t.title !== currentTitle);
  return siblings.slice(0, 3);
}

export default ToolPageShell;
