#!/usr/bin/env node
/**
 * Verifies that every public-read table and RLS-support function is reachable
 * by the anon role. Run after every migration in CI to catch missing GRANTs
 * before they hit users (this is what caused the "permission denied for
 * function has_role" outage in prod).
 *
 * Reads SUPABASE_URL + SUPABASE_ANON_KEY from env. Falls back to the values
 * baked into src/integrations/supabase/client.ts (via VITE_* env) for local
 * runs. Exits non-zero on the first failure.
 */
const SUPABASE_URL = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
const ANON_KEY = process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

if (!SUPABASE_URL || !ANON_KEY) {
  console.error("[rls-check] Missing SUPABASE_URL or SUPABASE_ANON_KEY env vars.");
  process.exit(2);
}

// Tables the app expects to read without an authenticated session.
const PUBLIC_READ_TABLES = [
  "tools",
  "categories",
  "i18n_locales",
  "i18n_translations",
  "i18n_namespaces",
  "i18n_strings",
];

// Tables the app queries with specific columns that must exist.
const SCHEMA_CHECKS = [
  { table: "tools", columns: "id,slug,title,is_published,icon_name,hero_image_url" },
  { table: "categories", columns: "id,slug,name,icon" },
];

async function head(table, columns = "*") {
  const url = `${SUPABASE_URL}/rest/v1/${table}?select=${encodeURIComponent(columns)}&limit=1`;
  const res = await fetch(url, {
    headers: { apikey: ANON_KEY, Authorization: `Bearer ${ANON_KEY}` },
  });
  const body = await res.text();
  return { status: res.status, body };
}

const failures = [];

for (const t of PUBLIC_READ_TABLES) {
  const { status, body } = await head(t);
  if (status !== 200) failures.push({ check: `anon SELECT ${t}`, status, body });
}
for (const c of SCHEMA_CHECKS) {
  const { status, body } = await head(c.table, c.columns);
  if (status !== 200)
    failures.push({ check: `schema columns ${c.table}(${c.columns})`, status, body });
}

if (failures.length > 0) {
  console.error(`[rls-check] ${failures.length} failure(s):`);
  for (const f of failures) console.error("  -", JSON.stringify(f));
  process.exit(1);
}
console.log(`[rls-check] all ${PUBLIC_READ_TABLES.length + SCHEMA_CHECKS.length} checks passed`);
