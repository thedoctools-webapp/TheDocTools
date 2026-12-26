import { useQuery } from "@tanstack/react-query";
import { Input } from "@/components/ui/input";
import { useState } from "react";
import { PageHeading, Panel } from "../dashUi";

async function readXml(path: string) {
  const r = await fetch(path);
  if (!r.ok) throw new Error("Sitemap could not be loaded.");
  const xml = new DOMParser().parseFromString(await r.text(), "application/xml");
  if (xml.querySelector("parsererror")) throw new Error("Invalid sitemap XML.");
  return xml;
}
export default function Sitemap() {
  const [search, setSearch] = useState("");
  const query = useQuery({ queryKey: ["sitemap.generated-output"], queryFn: async () => {
    const index = await readXml("/sitemap.xml");
    const files = [...index.querySelectorAll("sitemap > loc")].map((n) => new URL(n.textContent!).pathname);
    const shards = await Promise.all(files.map(readXml));
    return shards.flatMap((s) => [...s.querySelectorAll("url > loc")].map((n) => n.textContent!));
  } });
  return <><PageHeading title="Sitemap" description="Read the actual generated XML, including published articles and documentation." />
    <Panel title="Generated sitemap"><p className="mb-4 text-sm text-muted-foreground">Database exclusion controls are not connected to this output. No exclusion or inclusion changes are applied here. New content reaches this XML on the next approved publish.</p>
      <Input aria-label="Search sitemap URLs" placeholder="Search URLs" value={search} onChange={(e) => setSearch(e.target.value)} />
      {query.isLoading ? <p role="status" className="mt-4">Loading sitemap...</p> : query.error ? <p role="alert" className="mt-4 text-destructive">{query.error.message}</p> : <><p className="mt-4 text-sm">{query.data?.length ?? 0} URLs in generated XML</p><ul className="mt-3 max-h-[32rem] divide-y overflow-auto">{query.data?.filter((p) => p.toLowerCase().includes(search.toLowerCase())).map((p) => <li key={p} className="break-all py-2 font-mono text-xs">{p}</li>)}</ul></>}
    </Panel></>;
}
