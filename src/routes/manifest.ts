// Route manifest scaffolding (R1). New routes register here; the existing
// hand-wired routes in App.tsx continue to work unchanged. A follow-up sprint
// migrates them progressively without a big-bang refactor.
//
// Consumers:
//   - future `AppRoutes` component that renders manifest entries
//   - sitemap generator (typed entries)
//   - link-graph audits and SEO tooling
//
// Keep entries alphabetized within each group for merge-friendly diffs.

import type { ComponentType, LazyExoticComponent } from "react";

export type RouteGate = "public" | "auth" | "admin";

export interface RouteDef {
  /** Router path (React Router v6 syntax). */
  path: string;
  /** Lazy component importer. */
  loader: () => Promise<{ default: ComponentType<unknown> }>;
  /** Access gate; drives ProtectedRoute / AdminRoute wrapping. */
  gate?: RouteGate;
  /** SEO hints for sitemap + link audits. */
  seo?: {
    title?: string;
    description?: string;
    changefreq?: "always" | "hourly" | "daily" | "weekly" | "monthly" | "yearly" | "never";
    priority?: number;
    noindex?: boolean;
  };
  /** Logical grouping label for chunk-hint tooling. */
  group?: "marketing" | "tool" | "dashboard" | "admin" | "auth" | "docs" | "trust";
}

// Seed with the routes that most benefit from typed metadata (trust + auth
// entry points). Additional routes migrate in follow-up sprints.
export const routeManifest: RouteDef[] = [
  {
    path: "/trust",
    loader: () => import("@/pages/Trust"),
    group: "trust",
    seo: { changefreq: "monthly", priority: 0.6 },
  },
  {
    path: "/security",
    loader: () => import("@/pages/marketing/Security"),
    group: "trust",
    seo: { changefreq: "yearly", priority: 0.4 },
  },
  {
    path: "/privacy",
    loader: () => import("@/pages/marketing/Privacy"),
    group: "trust",
    seo: { changefreq: "yearly", priority: 0.4 },
  },
  {
    path: "/dpa",
    loader: () => import("@/pages/Dpa"),
    group: "trust",
    seo: { changefreq: "yearly", priority: 0.3 },
  },
  {
    path: "/status",
    loader: () => import("@/pages/marketing/Status"),
    group: "trust",
    seo: { changefreq: "daily", priority: 0.5 },
  },
];

/** Lookup used by SEO + link tooling. */
export const routesByPath: Record<string, RouteDef> = Object.fromEntries(
  routeManifest.map((r) => [r.path, r]),
);

// Type helper so future migrations can accept either lazy or eager imports.
export type AnyLazyRoute = LazyExoticComponent<ComponentType<unknown>>;
