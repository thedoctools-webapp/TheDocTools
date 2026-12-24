// Admin dashboard totals. Every figure is summed over the complete list read
// with readAllRows, never over one capped response.

export interface ToolRunRow {
  tool_slug: string;
  run_count: number | string;
}

export function topToolsByRuns(rows: ToolRunRow[], top = 10): Array<[string, number]> {
  const totals = new Map<string, number>();
  for (const r of rows) totals.set(r.tool_slug, (totals.get(r.tool_slug) ?? 0) + Number(r.run_count));
  return Array.from(totals.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, top);
}

export function signupsByDay(rows: Array<{ created_at: string }>): Array<[string, number]> {
  const byDay = new Map<string, number>();
  for (const r of rows) {
    const day = new Date(r.created_at).toISOString().slice(0, 10);
    byDay.set(day, (byDay.get(day) ?? 0) + 1);
  }
  return Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));
}

export interface DailyEventRow {
  event_name: string;
  count: number | string;
  unique_users: number | string;
}

export function eventTotals(rows: DailyEventRow[]) {
  const perEvent = new Map<string, number>();
  let events = 0;
  let userDays = 0;
  for (const r of rows) {
    const n = Number(r.count);
    events += n;
    userDays += Number(r.unique_users);
    perEvent.set(r.event_name, (perEvent.get(r.event_name) ?? 0) + n);
  }
  const topEvents = Array.from(perEvent.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10);
  return { events, userDays, topEvents };
}
