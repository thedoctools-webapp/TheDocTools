/**
 * Wave S6 | Registry-driven SEO components.
 *
 * Thin adapters over the existing `<SEOHead>` that pull title, description,
 * canonical, OG image, and JSON-LD graph directly from the SEO registry.
 * Every hub, tool page, and workflow page should render exactly ONE of these
 * so metadata stays deterministic.
 */
import SEOHead from "@/components/SEOHead";
import { categoryMeta, subcategoryMeta, toolMeta, workflowMeta } from "@/seo/meta";
import { categoryGraph, subcategoryGraph, toolGraph, workflowGraph } from "@/seo/jsonld";
import { ogImage } from "@/seo/og";
import { url } from "@/seo/urls";
import type { Category, Subcategory } from "@/seo/registry/categories";
import type { Tool } from "@/seo/registry/tools";
import type { Workflow } from "@/seo/registry/workflows";

export const ToolSeo = ({ tool, category }: { tool: Tool; category: Category }) => {
  const meta = toolMeta(tool);
  return (
    <SEOHead
      title={meta.title}
      description={meta.description}
      canonical={url.absolute(url.tool(category, tool))}
      ogImage={ogImage("tool", tool.slug)}
      jsonLd={toolGraph(tool, category)}
      noindex={!tool.indexable}
    />
  );
};

export const CategorySeo = ({ category, tools }: { category: Category; tools: Tool[] }) => {
  const meta = categoryMeta(category);
  return (
    <SEOHead
      title={meta.title}
      description={meta.description}
      canonical={url.absolute(url.category(category))}
      ogImage={ogImage("category", category.slug)}
      jsonLd={categoryGraph(category, tools)}
    />
  );
};

export const SubcategorySeo = ({
  category,
  subcategory,
  tools,
}: {
  category: Category;
  subcategory: Subcategory;
  tools: Tool[];
}) => {
  const meta = subcategoryMeta(category, subcategory);
  return (
    <SEOHead
      title={meta.title}
      description={meta.description}
      canonical={url.absolute(url.subcategory(category, subcategory))}
      ogImage={ogImage("subcategory", `${category.slug}-${subcategory.slug}`)}
      jsonLd={subcategoryGraph(category, subcategory, tools)}
    />
  );
};

export const WorkflowSeo = ({ workflow }: { workflow: Workflow }) => {
  const meta = workflowMeta(workflow);
  return (
    <SEOHead
      title={meta.title}
      description={meta.description}
      canonical={url.absolute(url.workflow(workflow))}
      ogImage={ogImage("workflow", workflow.slug)}
      jsonLd={workflowGraph(workflow)}
      noindex={!workflow.indexable}
    />
  );
};
