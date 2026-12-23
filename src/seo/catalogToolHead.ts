/**
 * The name and description a catalogue tool's own page shows. A tool built
 * under src/tools/<slug>/ shows its config's name and description; an older
 * page shows the catalogue entry. Used by the build-time copy and its test.
 */
import type { ToolDef } from "@/lib/toolCategories";
import { getToolConfig } from "@/tools/registry";
import { toolHead, type ToolFaq, type ToolHead } from "./toolHead";

export function shownToolText(tool: Pick<ToolDef, "href" | "title" | "description">): { title: string; description: string } {
  const config = getToolConfig(tool.href.replace(/^\//, ""));
  return config ? { title: config.name, description: config.description } : { title: tool.title, description: tool.description };
}

export function catalogToolHead(tool: Pick<ToolDef, "href" | "title" | "description">, faqs: ToolFaq[] = []): ToolHead {
  const shown = shownToolText(tool);
  return toolHead(tool.href, shown.title, shown.description, faqs);
}
