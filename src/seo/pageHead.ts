/**
 * One source for the title, description and heading of every listed page
 * that is not a tool: category hubs, converter pages, workflows and the
 * catalogue pages. The pages render these values and the build-time copy
 * (scripts/prerender-tools.ts) writes the same ones into the served HTML.
 */
import { categories as legacyCategories, type ToolCategory } from "@/lib/toolCategories";
import { converterPairs, type ConverterPair } from "@/lib/converterPairs";
import { getPageSEO } from "@/lib/seoConfig";
import { CATEGORIES, type Category, type Subcategory } from "./registry/categories";
import { TOOLS } from "./registry/tools";
import { WORKFLOWS, type Workflow } from "./registry/workflows";
import { url } from "./urls";
import { INFO_PAGES } from "./infoPages";

export interface PageHead {
  path: string;
  title: string;
  description: string;
  h1: string;
}

export interface PageLink {
  href: string;
  label: string;
}

export interface ListedPage extends PageHead {
  links: PageLink[];
}

export const slugifyCategory = (s: string) =>
  s.toLowerCase().replace(/&/g, "and").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");

export const categoryHead = (c: Category): PageHead => ({
  path: url.category(c),
  title: `${c.name} | DocTools`,
  description: c.description,
  h1: c.h1,
});

export const subcategoryHead = (c: Category, s: Subcategory): PageHead => ({
  path: url.subcategory(c, s),
  title: `${s.name} tools | ${c.name} | DocTools`,
  description: `${s.summary} The tools run in your browser with no signup; a tool that uses an outside service says so on its page.`,
  h1: s.name,
});

export const workflowHead = (w: Workflow): PageHead => ({
  path: url.workflow(w),
  title: `${w.name} | DocTools workflow`,
  description: w.description,
  h1: w.h1,
});

export const workflowsIndexHead = (): PageHead => ({
  path: url.workflows(),
  title: "Document workflows | DocTools",
  description:
    "Multi-step recipes that combine DocTools tools to solve real jobs: prepare a PDF for email, turn a scan into a searchable PDF, and more.",
  h1: "Recipes that chain DocTools together",
});

export const toolCategoryHead = (c: ToolCategory): PageHead => ({
  path: `/tools/${slugifyCategory(c.label)}`,
  title: `${c.label} tools | DocTools`,
  description: `Browse ${c.tools.length} free, browser-based ${c.label.toLowerCase()} tools. No signup, files processed on your device.`,
  h1: c.label,
});

export const converterHead = (p: ConverterPair): PageHead => ({
  path: url.converter(p.slug),
  title: `${p.from} to ${p.to} Converter | Free, Private, In-Browser | DocTools`,
  description: `Convert ${p.from} to ${p.to} online, free, and without uploads. Files never leave your device.`,
  h1: `Convert ${p.from} to ${p.to}, free and private`,
});

/** Every listed non-tool page whose values come from code, with the links its page shows. */
export function listedPages(): ListedPage[] {
  const pages: ListedPage[] = [];
  const toolLink = (c: Category) => (t: (typeof TOOLS)[number]): PageLink => ({ href: url.tool(c, t), label: t.name });

  for (const c of CATEGORIES) {
    const tools = TOOLS.filter((t) => t.categoryId === c.id && t.indexable);
    pages.push({
      ...categoryHead(c),
      links: [
        ...c.subcategories.map((s) => ({ href: url.subcategory(c, s), label: s.name })),
        ...tools.map(toolLink(c)),
      ],
    });
    for (const s of c.subcategories) {
      pages.push({
        ...subcategoryHead(c, s),
        links: [
          { href: url.category(c), label: c.name },
          ...tools.filter((t) => t.subcategoryId === s.id).map(toolLink(c)),
        ],
      });
    }
  }

  for (const c of legacyCategories) {
    pages.push({ ...toolCategoryHead(c), links: c.tools.map((t) => ({ href: t.href, label: t.title })) });
  }

  for (const p of converterPairs) {
    pages.push({
      ...converterHead(p),
      links: [
        ...(p.via ? [{ href: p.via.href, label: p.via.title }] : []),
        { href: p.toolHref, label: p.toolTitle },
      ],
    });
  }

  const workflows = WORKFLOWS.filter((w) => w.indexable);
  pages.push({ ...workflowsIndexHead(), links: workflows.map((w) => ({ href: url.workflow(w), label: w.name })) });
  for (const w of workflows) {
    pages.push({ ...workflowHead(w), links: [{ href: url.workflows(), label: "Workflows" }] });
  }

  const allTools = getPageSEO("/tools");
  pages.push({
    path: "/tools",
    title: allTools.title,
    description: allTools.description,
    h1: "All tools",
    links: legacyCategories.flatMap((c) => [
      { href: `/tools/${slugifyCategory(c.label)}`, label: c.label },
      ...c.tools.map((t) => ({ href: t.href, label: t.title })),
    ]),
  });

  const blog = getPageSEO("/blog");
  pages.push({ path: "/blog", title: blog.title, description: blog.description, h1: "Blog", links: [] });

  const docs = getPageSEO("/docs");
  pages.push({ path: "/docs", title: docs.title, description: docs.description, h1: "Documentation", links: [] });

  for (const [path, head] of Object.entries(INFO_PAGES)) pages.push({ path, ...head, links: [] });

  return pages;
}
