// Startup-time schema validation for the `tools` table. Runs one lightweight
// select at app boot and exposes drift state to any subscriber (the admin
// banner in particular). This catches missing columns from an un-applied
// migration BEFORE they break tool pages with an opaque 400.
//
// We only check the fields the client actively depends on. Optional fields
// (metadata_jsonb etc.) are validated implicitly by the row shape once a row
// comes back.

import { supabase } from "@/integrations/supabase/client";

export interface SchemaStatus {
  ok: boolean;
  checkedAt: number;
  missingColumns: string[];
  message?: string;
}

const REQUIRED_TOOL_COLUMNS = [
  "id",
  "slug",
  "title",
  "is_published",
  "icon_name",
  "hero_image_url",
  "category_id",
  "visibility",
  "lifecycle_state",
] as const;

let cached: SchemaStatus = { ok: true, checkedAt: 0, missingColumns: [] };
const subscribers = new Set<(s: SchemaStatus) => void>();

function publish(status: SchemaStatus) {
  cached = status;
  for (const fn of subscribers) {
    try {
      fn(status);
    } catch {
      // ignore
    }
  }
}

export function subscribeSchemaStatus(fn: (s: SchemaStatus) => void): () => void {
  subscribers.add(fn);
  fn(cached);
  return () => subscribers.delete(fn);
}

export function getSchemaStatus(): SchemaStatus {
  return cached;
}

// PostgREST returns 400 with a message like:
//   "column tools.icon_name does not exist"
// on schema drift. We parse those to surface a helpful list.
function extractMissingColumns(message: string): string[] {
  const out: string[] = [];
  const re = /column\s+tools\.([a-z0-9_]+)\s+does\s+not\s+exist/gi;
  let m: RegExpExecArray | null;
  while ((m = re.exec(message)) !== null) out.push(m[1]);
  return out;
}

export async function validateToolsSchema(): Promise<SchemaStatus> {
  const select = REQUIRED_TOOL_COLUMNS.join(",");
  try {
    const { error } = await supabase.from("tools").select(select).limit(1);
    if (error) {
      const missing = extractMissingColumns(error.message || "");
      const status: SchemaStatus = {
        ok: false,
        checkedAt: Date.now(),
        missingColumns: missing,
        message: error.message,
      };
      publish(status);
      // eslint-disable-next-line no-console
      console.error("[schema] tools drift detected", status);
      return status;
    }
    const status: SchemaStatus = { ok: true, checkedAt: Date.now(), missingColumns: [] };
    publish(status);
    return status;
  } catch (e) {
    const status: SchemaStatus = {
      ok: false,
      checkedAt: Date.now(),
      missingColumns: [],
      message: e instanceof Error ? e.message : String(e),
    };
    publish(status);
    return status;
  }
}
