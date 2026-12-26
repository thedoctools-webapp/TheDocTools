import { Link } from "react-router-dom";
import { markdownBlocks, markdownInline } from "@/seo/contentMarkdown";

const inline = (s: string) => markdownInline(s).map((t, i) => t.bold
  ? <strong key={i} className="font-semibold text-foreground">{t.text}</strong>
  : t.href ? (t.href.startsWith("/")
    ? <Link key={i} to={t.href} className="font-medium text-primary underline underline-offset-4">{t.text}</Link>
    : <a key={i} href={t.href} rel="noopener noreferrer" className="font-medium text-primary underline underline-offset-4">{t.text}</a>) : t.text);

export default function EditorialMarkdown({ source }: { source: string }) {
  return <>{markdownBlocks(source).map((b, i) => {
    if (b.type === "h2") return <h2 key={i} className="mt-10 font-display text-2xl font-bold text-foreground">{inline(b.lines[0])}</h2>;
    if (b.type === "h3") return <h3 key={i} className="mt-8 text-xl font-semibold text-foreground">{inline(b.lines[0])}</h3>;
    if (b.type === "table") return <div key={i} className="mt-6 overflow-x-auto rounded-xl border border-border"><table className="w-full text-sm"><thead><tr className="border-b border-border bg-muted">{b.rows[0].map((c, j) => <th key={j} className="px-4 py-2 text-left font-semibold text-foreground">{inline(c)}</th>)}</tr></thead><tbody>{b.rows.slice(1).map((r, j) => <tr key={j} className="border-b border-border last:border-0">{r.map((c, k) => <td key={k} className="px-4 py-2">{inline(c)}</td>)}</tr>)}</tbody></table></div>;
    if (b.type === "ul" || b.type === "ol") { const Tag = b.type; return <Tag key={i} className={`mt-4 space-y-2 pl-6 ${b.type === "ul" ? "list-disc" : "list-decimal"}`}>{b.lines.map((l, j) => <li key={j}>{inline(l)}</li>)}</Tag>; }
    return <p key={i} className="mt-4">{inline(b.lines.join(" "))}</p>;
  })}</>;
}