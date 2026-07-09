/**
 * D+180 | Glossary parity check.
 *
 * Fails if any entityId referenced by a tool or category is missing from
 * ENTITIES. Add to CI alongside `content:audit`.
 */
import { TOOLS } from "../src/seo/registry/tools";
import { CATEGORIES } from "../src/seo/registry/categories";
import { ENTITIES } from "../src/seo/registry/entities";

const used = new Set<string>();
for (const t of TOOLS) {
  for (const id of t.entityIds) used.add(id);
  for (const id of t.content?.glossaryRefs ?? []) used.add(id);
}
for (const c of CATEGORIES) {
  for (const id of c.entityIds) used.add(id);
  for (const s of c.subcategories) for (const id of s.entityIds) used.add(id);
}

const missing = [...used].filter((id) => !ENTITIES[id]).sort();
const defined = Object.keys(ENTITIES).length;
console.log(`glossary parity | ${used.size} referenced | ${defined} defined | ${missing.length} missing`);
if (missing.length) {
  console.error("MISSING entity definitions:\n" + missing.map((m) => "  ! " + m).join("\n"));
  process.exit(1);
}
