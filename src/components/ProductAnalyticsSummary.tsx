import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { readAllRows } from "@/lib/accountExport";
import { summarizeProductEvents, type ProductEventRow } from "@/lib/productAnalytics";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { saveBrowserDownload } from "@/lib/files/download";
import { toCsv } from "@/tools/shared/csv";

export default function ProductAnalyticsSummary() {
  const [days, setDays] = useState(30);
  const [search, setSearch] = useState("");
  const query = useQuery({ queryKey: ["product.analytics.summary", days], queryFn: async () => {
    const from = new Date(Date.now() - days * 86400000).toISOString();
    const rows = await readAllRows<ProductEventRow>("registered product events", (lo, hi) => supabase.from("track_events")
      .select("event_id,name,occurred_at,properties").gte("occurred_at", from)
      .in("name", ["tool.opened", "tool.run_started", "tool.run_succeeded", "tool.run_failed", "tool.output_downloaded"])
      .order("occurred_at").order("id").range(lo, hi));
    return { tools: summarizeProductEvents(rows), from, checkedAt: new Date().toISOString() };
  }, staleTime: 60000 });
  const data = query.data;
  const download = () => {
    if (!data) return;
    const bytes = toCsv(["Tool", "Views", "Starts", "Successes", "Failures", "Downloads", "Success rate (finished operations)", "Average measured duration (ms)"], data.tools.map((t) => [t.slug, String(t.views), String(t.starts), String(t.successes), String(t.failures), String(t.downloads), t.successRate == null ? "Unavailable" : String(t.successRate), t.averageDurationMs == null ? "Unavailable" : String(t.averageDurationMs)]));
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "text/csv;charset=utf-8" }));
    saveBrowserDownload(url, "doctools-product-analytics.csv"); setTimeout(() => URL.revokeObjectURL(url), 30000);
  };
  return <section className="mt-6 rounded-xl border bg-card p-4">
    <h2 className="font-display text-lg font-semibold">Registered product events</h2>
    <p className="mt-2 text-sm text-muted-foreground">Source: existing track_events. Success rate uses success / (success + failure), not starts. Durations use only measured successful runs. These counts are not added to legacy analytics totals.</p>
    <div className="my-4 flex flex-wrap gap-3">{[7, 30, 90].map((n) => <Button key={n} variant={days === n ? "default" : "outline"} onClick={() => setDays(n)}>Last {n} days</Button>)}<Button variant="outline" disabled={!data} onClick={download}>Export product report CSV</Button></div>
    <Input aria-label="Search product analytics tools" placeholder="Search tool" value={search} onChange={(e) => setSearch(e.target.value)} />
    {query.isLoading ? <p role="status" className="mt-4">Loading product events...</p> : query.error ? <p role="alert" className="mt-4">Product events could not be read. No metrics or report are shown.</p> : data && <>
      <p className="my-4 text-xs text-muted-foreground">Period starts {new Date(data.from).toLocaleString()} | Read {new Date(data.checkedAt).toLocaleString()}</p>
      {!data.tools.length ? <p>No registered tool events in this period.</p> : <div className="max-h-[30rem] overflow-auto"><table className="w-full text-left text-sm"><thead><tr>{["Tool", "Views", "Starts", "Succeeded", "Failed", "Downloaded", "Success rate", "Mean measured ms"].map((h) => <th key={h} className="p-2" scope="col">{h}</th>)}</tr></thead><tbody>{data.tools.filter((t) => t.slug.includes(search.toLowerCase())).map((t) => <tr key={t.slug} className="border-t"><td className="p-2">{t.slug}</td>{[t.views, t.starts, t.successes, t.failures, t.downloads].map((n, i) => <td className="p-2" key={i}>{n}</td>)}<td className="p-2">{t.successRate == null ? "Unavailable" : `${(t.successRate * 100).toFixed(1)}%`}</td><td className="p-2">{t.averageDurationMs == null ? "Unavailable" : Math.round(t.averageDurationMs)}</td></tr>)}</tbody></table></div>}
    </>}
  </section>;
}