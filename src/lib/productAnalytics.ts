export interface ProductEventRow { event_id: string; name: string; occurred_at: string; properties: unknown }
export interface ToolSummary { slug: string; views: number; starts: number; successes: number; failures: number; downloads: number; successRate: number | null; averageDurationMs: number | null }
export function summarizeProductEvents(rows: ProductEventRow[]): ToolSummary[] {
  const seen = new Set<string>();
  const tools = new Map<string, ToolSummary & { durationTotal: number; durationCount: number }>();
  for (const row of rows) {
    if (seen.has(row.event_id)) continue;
    seen.add(row.event_id);
    const properties = row.properties && typeof row.properties === "object" && !Array.isArray(row.properties) ? row.properties as Record<string, unknown> : {};
    const slug = properties.tool_slug;
    if (typeof slug !== "string" || !/^[a-z0-9-]{1,100}$/.test(slug)) continue;
    const t = tools.get(slug) ?? { slug, views: 0, starts: 0, successes: 0, failures: 0, downloads: 0, successRate: null, averageDurationMs: null, durationTotal: 0, durationCount: 0 };
    if (row.name === "tool.opened") t.views++;
    if (row.name === "tool.run_started") t.starts++;
    if (row.name === "tool.run_succeeded") {
      t.successes++;
      const duration = properties.duration_ms;
      if (typeof duration === "number" && Number.isFinite(duration) && duration >= 0) { t.durationTotal += duration; t.durationCount++; }
    }
    if (row.name === "tool.run_failed") t.failures++;
    if (row.name === "tool.output_downloaded") t.downloads++;
    tools.set(slug, t);
  }
  return [...tools.values()].map(({ durationTotal, durationCount, ...t }) => ({ ...t,
    successRate: t.successes + t.failures ? t.successes / (t.successes + t.failures) : null,
    averageDurationMs: durationCount ? durationTotal / durationCount : null,
  })).sort((a, b) => b.starts - a.starts || a.slug.localeCompare(b.slug));
}