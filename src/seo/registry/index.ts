/**
 * Wave S1 | Registry barrel + integrity checks.
 *
 * Import from `@/seo/registry` everywhere. Runs a light dev-only assertion pass
 * so registry drift (unknown category id, orphan related tool, missing entity)
 * is caught the moment the module loads in development.
 */

export * from "./entities";
export * from "./categories";
export * from "./tools";
export * from "./workflows";

import { CATEGORIES, CATEGORY_MAP } from "./categories";
import { ENTITIES } from "./entities";
import { TOOLS, TOOL_MAP } from "./tools";
import { WORKFLOWS } from "./workflows";

/**
 * Returns a list of integrity problems in the registry. Empty array means
 * healthy. Exported so build/audit scripts and dev-time assertions share the
 * same rules.
 */
export function auditRegistry(): string[] {
  const problems: string[] = [];

  for (const tool of TOOLS) {
    const category = CATEGORY_MAP[tool.categoryId];
    if (!category) {
      problems.push(`tool ${tool.id}: unknown categoryId "${tool.categoryId}"`);
      continue;
    }
    const sub = category.subcategories.find((s) => s.id === tool.subcategoryId);
    if (!sub) {
      problems.push(`tool ${tool.id}: unknown subcategoryId "${tool.subcategoryId}" for category "${tool.categoryId}"`);
    }
    for (const entityId of tool.entityIds) {
      if (!ENTITIES[entityId]) {
        problems.push(`tool ${tool.id}: unknown entityId "${entityId}"`);
      }
    }
    for (const relatedId of tool.relatedIds) {
      if (!TOOL_MAP[relatedId]) {
        problems.push(`tool ${tool.id}: relatedId "${relatedId}" not in registry`);
      }
    }
  }

  for (const category of CATEGORIES) {
    for (const entityId of category.entityIds) {
      if (!ENTITIES[entityId]) {
        problems.push(`category ${category.id}: unknown entityId "${entityId}"`);
      }
    }
  }

  for (const workflow of WORKFLOWS) {
    for (const step of workflow.steps) {
      if (!TOOL_MAP[step.toolId]) {
        // Workflows may reference tools we haven't seeded yet in later
        // batches; downgrade to a soft warning rather than a hard failure.
        problems.push(`workflow ${workflow.id}: step toolId "${step.toolId}" not (yet) in registry`);
      }
    }
  }

  return problems;
}

if (import.meta.env?.DEV) {
  const problems = auditRegistry();
  if (problems.length) {
    // eslint-disable-next-line no-console
    console.warn("[SEO registry] integrity problems:\n" + problems.map((p) => " - " + p).join("\n"));
  }
}
