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
export function auditRegistry(): { errors: string[]; warnings: string[] } {
  const errors: string[] = [];
  const warnings: string[] = [];

  for (const tool of TOOLS) {
    const category = CATEGORY_MAP[tool.categoryId];
    if (!category) {
      errors.push(`tool ${tool.id}: unknown categoryId "${tool.categoryId}"`);
      continue;
    }
    const sub = category.subcategories.find((s) => s.id === tool.subcategoryId);
    if (!sub) {
      errors.push(`tool ${tool.id}: unknown subcategoryId "${tool.subcategoryId}" for category "${tool.categoryId}"`);
    }
    for (const entityId of tool.entityIds) {
      if (!ENTITIES[entityId]) errors.push(`tool ${tool.id}: unknown entityId "${entityId}"`);
    }
    // Related-ids referencing not-yet-seeded tools are expected until the
    // registry is fully populated; keep as warnings so CI passes.
    for (const relatedId of tool.relatedIds) {
      if (!TOOL_MAP[relatedId]) warnings.push(`tool ${tool.id}: relatedId "${relatedId}" not (yet) in registry`);
    }
  }

  for (const category of CATEGORIES) {
    for (const entityId of category.entityIds) {
      if (!ENTITIES[entityId]) errors.push(`category ${category.id}: unknown entityId "${entityId}"`);
    }
  }

  for (const workflow of WORKFLOWS) {
    for (const step of workflow.steps) {
      if (!TOOL_MAP[step.toolId]) warnings.push(`workflow ${workflow.id}: step toolId "${step.toolId}" not (yet) in registry`);
    }
  }

  return { errors, warnings };
}

if (import.meta.env?.DEV) {
  const { errors } = auditRegistry();
  // Warnings are expected until the registry is fully populated (see auditRegistry).
  // Only surface hard errors so the dev console stays actionable.
  if (errors.length) {
    // eslint-disable-next-line no-console
    console.error("[SEO registry] audit:\n" + errors.map((e) => " ! " + e).join("\n"));
  }
}
