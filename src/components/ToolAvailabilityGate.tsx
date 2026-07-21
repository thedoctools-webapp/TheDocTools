// Wraps a tool page and gates rendering on schema-drift status.
//
// - Regular users: if drift is detected AND affects a column the tool depends
//   on (or the tool slug is on the explicit disable list), we hide the tool
//   behind a friendly "temporarily unavailable" panel with a recovery link.
// - Admins: the tool still renders so they can debug, plus a compact status
//   banner shows exactly which columns are missing. The global
//   `SchemaDriftBanner` already shows the full detail sitewide.
//
// The set of tool slugs whose experience depends on the catalog (`tools`
// table) is centralized in `DYNAMIC_TOOL_SLUGS`. Fully client-side tools
// (merge-pdf, split-pdf, etc.) do NOT depend on catalog columns and stay
// enabled even when drift is present.
import { ReactNode, useEffect, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { AlertTriangle, ShieldAlert, Home, Search } from "lucide-react";
import { useUserRole } from "@/hooks/useUserRole";
import { subscribeSchemaStatus, type SchemaStatus } from "@/lib/monitoring/schemaValidator";

interface ToolAvailabilityGateProps {
  /** URL slug (no leading slash). Falls back to current location. */
  slug?: string;
  /** Columns of `tools` this page reads; drift on any hides the tool. */
  requires?: string[];
  children: ReactNode;
}

// Slugs whose UI depends on the catalog (dynamic content, related tools,
// icons pulled from `tools` rows). Kept explicit so we don't over-block.
const DYNAMIC_TOOL_SLUGS = new Set<string>([
  "all-tools",
  "tools",
  "categories",
]);

export default function ToolAvailabilityGate({
  slug,
  requires,
  children,
}: ToolAvailabilityGateProps) {
  const { isAdmin } = useUserRole();
  const location = useLocation();
  const [status, setStatus] = useState<SchemaStatus | null>(null);
  useEffect(() => subscribeSchemaStatus(setStatus), []);

  const effectiveSlug = (slug ?? location.pathname.split("/").filter(Boolean)[0] ?? "").toLowerCase();

  if (!status || status.ok) return <>{children}</>;

  const missing = new Set(status.missingColumns);
  const requiresHit = (requires ?? []).some((c) => missing.has(c));
  const dynamicHit = DYNAMIC_TOOL_SLUGS.has(effectiveSlug);
  const disabled = requiresHit || dynamicHit;

  if (!disabled) {
    // Not affected: render normally. Admin banner already handled globally.
    return <>{children}</>;
  }

  if (isAdmin) {
    return (
      <>
        <div
          role="status"
          className="mb-4 flex items-start gap-3 rounded-lg border border-warning/40 bg-warning-subtle p-3 text-xs text-foreground"
        >
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-warning" aria-hidden />
          <div>
            <strong>Admin-only notice:</strong> this tool would be hidden for end users because
            schema drift affects columns it reads (
            <code className="font-mono">
              {(requires ?? []).filter((c) => missing.has(c)).join(", ") ||
                status.missingColumns.join(", ") ||
                "tools"}
            </code>
            ). Apply the latest migration to restore it publicly.
          </div>
        </div>
        {children}
      </>
    );
  }

  return <ToolUnavailable slug={effectiveSlug} />;
}

function ToolUnavailable({ slug }: { slug: string }) {
  return (
    <div className="mx-auto max-w-xl px-4 py-16 text-center">
      <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-warning-subtle">
        <AlertTriangle className="h-6 w-6 text-warning" aria-hidden />
      </div>
      <h1 className="font-display text-2xl font-semibold tracking-tight">
        This tool is temporarily unavailable
      </h1>
      <p className="mt-2 text-sm text-muted-foreground">
        We are updating the underlying catalog and this tool is briefly offline. Please try
        again in a few minutes | your files are never uploaded, so nothing was lost.
      </p>
      <div className="mt-6 flex flex-wrap items-center justify-center gap-2">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-accent"
        >
          <Home className="h-3.5 w-3.5" /> Go home
        </Link>
        <Link
          to={`/search?q=${encodeURIComponent(slug.replace(/-/g, " "))}`}
          className="inline-flex items-center gap-1.5 rounded-md border bg-background px-3 py-1.5 text-sm hover:bg-accent"
        >
          <Search className="h-3.5 w-3.5" /> Find a similar tool
        </Link>
      </div>
    </div>
  );
}
