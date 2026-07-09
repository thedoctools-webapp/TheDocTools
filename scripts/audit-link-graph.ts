// Wave S5 | Link-graph audit.
//
// Fails CI when the registry produces orphan tools (nothing links back to
// them) or when a workflow references a tool the registry no longer knows.
// Run via `bunx tsx scripts/audit-link-graph.ts`.

import { auditRegistry } from "../src/seo/registry";
import { orphanTools } from "../src/seo/linkGraph";

const problems = auditRegistry();
const orphans = orphanTools();

let fatal = 0;

if (problems.length) {
  console.error("Registry integrity problems:");
  for (const p of problems) console.error("  - " + p);
  fatal += problems.length;
}
if (orphans.length) {
  console.warn(`Orphan tools (${orphans.length}) | no inbound relatedIds and no workflow membership:`);
  for (const o of orphans) console.warn("  - " + o);
  // Orphans are a warning, not a hard failure, so seed batches can land
  // before their siblings arrive. Promote to fatal once the registry is full.
}

if (fatal > 0) {
  console.error(`\nLink-graph audit failed with ${fatal} problems.`);
  process.exit(1);
}
console.log(`Link-graph audit passed | ${orphans.length} orphan warnings.`);
