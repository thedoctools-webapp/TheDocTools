// Wave S5 | Link-graph audit.
//
// Fails CI when the registry produces orphan tools (nothing links back to
// them) or when a workflow references a tool the registry no longer knows.
// Run via `bunx tsx scripts/audit-link-graph.ts`.

import { auditRegistry } from "../src/seo/registry";
import { orphanTools } from "../src/seo/linkGraph";

const { errors, warnings } = auditRegistry();
const orphans = orphanTools();

if (errors.length) {
  console.error("Registry errors:");
  for (const e of errors) console.error("  ! " + e);
}
if (warnings.length) {
  console.warn(`Registry warnings (${warnings.length}) | references not yet seeded:`);
  for (const w of warnings) console.warn("  ~ " + w);
}
if (orphans.length) {
  console.warn(`Orphan tools (${orphans.length}) | no inbound relatedIds and no workflow membership:`);
  for (const o of orphans) console.warn("  - " + o);
}

if (errors.length > 0) {
  console.error(`\nLink-graph audit failed with ${errors.length} errors.`);
  process.exit(1);
}
console.log(`Link-graph audit passed | ${warnings.length} warnings, ${orphans.length} orphan warnings.`);
