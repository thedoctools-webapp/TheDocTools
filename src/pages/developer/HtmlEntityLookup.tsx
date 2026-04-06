import { Code } from "lucide-react";
import DevToolLayout from "@/components/DevToolLayout";

const ENTITIES: Record<string, string> = {
  "&amp;":"&","&lt;":"<","&gt;":">","&quot;":'"',"&apos;":"'",
  "&nbsp;":" ","&copy;":"©","&reg;":"®","&trade;":"™",
  "&ndash;":"–","&mdash;":"—","&lsquo;":"'","&rsquo;":"'",
  "&ldquo;":"\u201C","&rdquo;":"\u201D","&bull;":"•","&hellip;":"…",
  "&euro;":"€","&pound;":"£","&yen;":"¥","&cent;":"¢",
  "&sect;":"§","&para;":"¶","&dagger;":"†","&Dagger;":"‡",
  "&larr;":"←","&rarr;":"→","&uarr;":"↑","&darr;":"↓",
  "&hearts;":"♥","&diams;":"♦","&clubs;":"♣","&spades;":"♠",
};

const HtmlEntityLookup = () => (
  <DevToolLayout
    title="HTML Entity Lookup"
    description="Search and browse HTML entity names and their characters"
    icon={Code}
    colorClass="bg-tool-dev-web"
    href="/html-entity-lookup"
    inputLabel="Search (entity name or character)"
    outputLabel="Matching Entities"
    inputPlaceholder="Search for an entity (e.g. amp, copy, euro)..."
    actionLabel="Search"
    process={(input) => {
      const q = input.trim().toLowerCase();
      if (!q) return Object.entries(ENTITIES).map(([e, c]) => `${e} → ${c}`).join("\n");
      const matches = Object.entries(ENTITIES).filter(([e, c]) => e.toLowerCase().includes(q) || c.includes(q));
      if (matches.length === 0) return "No matching entities found.";
      return matches.map(([e, c]) => `${e} → ${c}`).join("\n");
    }}
    liveProcess
  />
);

export default HtmlEntityLookup;
