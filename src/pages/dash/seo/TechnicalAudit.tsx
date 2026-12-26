import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import KpiCard from "@/components/app/KpiCard";
import { toCsv } from "@/tools/shared/csv";
import { saveBrowserDownload } from "@/lib/files/download";
import { PageHeading, Panel, EmptyState } from "../dashUi";

interface AuditReport {
  source: string; testedAt: string; urlsChecked: number; sitemapUrls: number; internalLinks: number;
  counts: Record<string, number>; issues: { path: string; code: string; details: string; severity: string }[];
}
export default function TechnicalAudit() {
  const [search, setSearch] = useState("");
  const query = useQuery({ queryKey: ["seo.build-audit"], queryFn: async () => {
    const r = await fetch("/seo/build-audit.json");
    if (!r.ok) throw new Error("No build audit is available.");
    return await r.json() as AuditReport;
  } });
  const data = query.data;
  const exportCsv = () => {
    if (!data) return;
    const bytes = toCsv(["Path", "Severity", "Issue", "Evidence"], data.issues.map((i) => [i.path, i.severity, i.code, i.details]));
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "text/csv;charset=utf-8" }));
    saveBrowserDownload(url, "doctools-seo-audit.csv");
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  return <>
    <PageHeading title="Technical SEO audit" description="Evidence from generated public HTML. This is a build snapshot, not a live crawl or Google indexing report." actions={<Button disabled={!data} onClick={exportCsv}>Export audit CSV</Button>} />
    {query.isLoading ? <p role="status">Loading audit...</p> : query.error ? <p role="alert">No build audit is available. Run the local build-output check before publishing.</p> : data && <>
      <p className="mb-4 text-sm text-muted-foreground">{data.source} | Checked {new Date(data.testedAt).toLocaleString()} | Content and link findings require human review.</p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><KpiCard label="URLs checked" value={data.urlsChecked} /><KpiCard label="Sitemap URLs" value={data.sitemapUrls} /><KpiCard label="Internal links" value={data.internalLinks} /><KpiCard label="Findings" value={data.issues.length} /></div>
      <Panel title="Metadata, canonical, sitemap, schema and link findings">
        <Input value={search} onChange={(e) => setSearch(e.target.value)} aria-label="Search audit findings" placeholder="Search path, issue or evidence" />
        {!data.issues.length ? <EmptyState title="No findings in this build snapshot" /> : <ul className="mt-4 max-h-[36rem] divide-y overflow-auto">{data.issues.filter((i) => `${i.path} ${i.code} ${i.details}`.toLowerCase().includes(search.toLowerCase())).map((i, n) => <li key={`${i.path}-${i.code}-${n}`} className="py-3"><p className="break-all text-sm font-medium">{i.severity} | {i.path}</p><p className="mt-1 text-sm">{i.code}</p><p className="mt-1 break-words text-xs text-muted-foreground">{i.details}</p></li>)}</ul>}
      </Panel>
    </>}
  </>;
}