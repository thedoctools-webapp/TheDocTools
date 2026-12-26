import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import KpiCard from "@/components/app/KpiCard";
import { saveBrowserDownload } from "@/lib/files/download";
import { AUDIT_PAGE_SIZE, auditIssuesCsv, buildAuditSchema, filterAuditIssues, filterLinkCoverage, linkCoverageCsv } from "@/seo/buildAudit";
import { PageHeading, Panel, EmptyState } from "../dashUi";

export default function TechnicalAudit() {
  const [params, setParams] = useSearchParams();
  const search = params.get("q") ?? "";
  const view = params.get("view") === "links" ? "links" : "findings";
  const severity = ["P0", "P1", "P2", "P3"].includes(params.get("severity") ?? "") ? params.get("severity")! : "all";
  const coverageFilter = ["orphans", "forwarding", "unverified"].includes(params.get("coverage") ?? "") ? params.get("coverage")! : "all";
  const query = useQuery({ queryKey: ["seo.build-audit"], queryFn: async ({ signal }) => {
    const r = await fetch("/seo/build-audit.json", { signal });
    if (!r.ok) throw new Error("No build audit is available.");
    return buildAuditSchema.parse(await r.json());
  }, retry: false });
  const data = query.data;
  const findings = filterAuditIssues(data?.issues ?? [], search, severity);
  const coverage = filterLinkCoverage(data?.linkCoverage ?? [], search, coverageFilter);
  const total = view === "links" ? coverage.length : findings.length;
  const pageCount = Math.max(1, Math.ceil(total / AUDIT_PAGE_SIZE));
  const requestedPage = Number(params.get("page") ?? 1);
  const page = Number.isSafeInteger(requestedPage) ? Math.min(pageCount, Math.max(1, requestedPage)) : 1;
  const start = (page - 1) * AUDIT_PAGE_SIZE;
  const update = (key: string, value: string) => setParams((previous) => {
    const next = new URLSearchParams(previous);
    if (value) next.set(key, value); else next.delete(key);
    if (key !== "page") next.delete("page");
    return next;
  }, { replace: true });
  const exportCsv = () => {
    if (!data || (view === "links" && !data.linkCoverage)) return;
    const bytes = view === "links" ? linkCoverageCsv(data, coverage) : auditIssuesCsv(data, findings);
    const url = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: "text/csv;charset=utf-8" }));
    saveBrowserDownload(url, view === "links" ? "doctools-link-coverage.csv" : "doctools-seo-audit.csv");
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  };
  return <>
    <PageHeading title="Technical SEO audit" description="Evidence from generated public HTML. This is a build snapshot, not a live crawl or Google indexing report." actions={<Button disabled={!data || !!query.error || (view === "links" && !data.linkCoverage)} onClick={exportCsv}>Export audit CSV</Button>} />
    {query.isLoading ? <p role="status">Loading audit...</p> : query.error ? <div role="alert"><p>No valid build audit is available. Run the local build-output check before publishing. No metrics or export are shown.</p><Button className="mt-3" variant="outline" onClick={() => void query.refetch()}>Retry audit read</Button></div> : data && <>
      <p className="mb-4 text-sm text-muted-foreground">{data.source} | Checked {new Date(data.testedAt).toLocaleString()} | Content and link findings require human review.</p>
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4"><KpiCard label="URLs checked" value={data.urlsChecked} /><KpiCard label="Sitemap URLs" value={data.sitemapUrls} /><KpiCard label="Internal link occurrences" value={data.internalLinks} /><KpiCard label="Findings" value={data.issues.length} /></div>
      <Panel title="Metadata, canonical, sitemap, schema and link findings">
        <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Audit report view">
          <Button variant={view === "findings" ? "default" : "outline"} aria-pressed={view === "findings"} onClick={() => update("view", "findings")}>Findings</Button>
          <Button variant={view === "links" ? "default" : "outline"} aria-pressed={view === "links"} onClick={() => update("view", "links")}>Internal link coverage</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Input className="min-w-0 flex-1 basis-60" value={search} onChange={(e) => update("q", e.target.value)} aria-label="Search audit findings" placeholder="Search path, issue or evidence" />
          <div className="w-full sm:w-56">
            {view === "findings" ? <Select value={severity} onValueChange={(v) => update("severity", v)}><SelectTrigger aria-label="Filter audit severity"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All priorities</SelectItem>{["P0", "P1", "P2", "P3"].map((v) => <SelectItem key={v} value={v}>{v}</SelectItem>)}</SelectContent></Select>
              : <Select value={coverageFilter} onValueChange={(v) => update("coverage", v)}><SelectTrigger aria-label="Filter link coverage"><SelectValue /></SelectTrigger><SelectContent><SelectItem value="all">All public pages</SelectItem><SelectItem value="orphans">No incoming pages</SelectItem><SelectItem value="forwarding">Links to forwarding pages</SelectItem><SelectItem value="unverified">Unverified destinations</SelectItem></SelectContent></Select>}
          </div>
        </div>
        {view === "links" && <p className="my-4 text-sm text-muted-foreground">Incoming coverage counts distinct source pages, excludes self-links and nofollow links, and scans only generated sitemap pages. Unverified destinations may work at runtime; they are not confirmed broken links. No links or article content are changed automatically.</p>}
        {view === "links" && !data.linkCoverage ? <EmptyState title="Link coverage is unavailable in this snapshot" hint="Run the current build-output audit to include per-page coverage." />
          : total === 0 ? <div className="mt-4"><EmptyState title={search || severity !== "all" || coverageFilter !== "all" ? "No results match these filters" : "No findings in this build snapshot"} /></div>
          : view === "findings" ? <ul className="mt-4 divide-y">{findings.slice(start, start + AUDIT_PAGE_SIZE).map((i, n) => <li key={`${i.path}-${i.code}-${start + n}`} className="py-3"><p className="break-all text-sm font-medium">{i.severity} | {i.path}</p><p className="mt-1 text-sm">{i.code}</p><p className="mt-1 break-words text-xs text-muted-foreground">{i.details}</p></li>)}</ul>
            : <div className="mt-4 overflow-x-auto"><table className="w-full text-left text-sm"><caption className="sr-only">Generated public page link coverage</caption><thead><tr>{["Page", "Incoming pages", "Outgoing pages", "Unverified links", "Forwarding links"].map((h) => <th key={h} scope="col" className="p-2">{h}</th>)}</tr></thead><tbody>{coverage.slice(start, start + AUDIT_PAGE_SIZE).map((r) => <tr key={r.path} className="border-t"><th scope="row" className="max-w-64 break-all p-2 font-medium">{r.path}</th>{[r.incomingPages, r.outgoingPages, r.unverifiedLinks, r.forwardingLinks].map((n, i) => <td className="p-2" key={i}>{n}</td>)}</tr>)}</tbody></table></div>}
        {(view !== "links" || data.linkCoverage) && <div className="mt-4 flex flex-wrap items-center justify-between gap-3"><p role="status" className="text-sm text-muted-foreground">{total} matching {view === "links" ? "pages" : "findings"} | Page {page} of {pageCount} | Export includes all matches</p><div className="flex gap-2"><Button variant="outline" disabled={page <= 1} onClick={() => update("page", String(page - 1))}>Previous audit page</Button><Button variant="outline" disabled={page >= pageCount} onClick={() => update("page", String(page + 1))}>Next audit page</Button></div></div>}
      </Panel>
    </>}
  </>;
}
