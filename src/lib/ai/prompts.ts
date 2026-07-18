// Wave B | Client-side prompt registry loader.
// Reads active prompt (system + user template) from `ai_prompts` and renders
// {{variable}} placeholders. Used by tools that need to keep streaming UX
// (via useAiRun) while sourcing prompt bodies centrally.

import { supabase } from "@/integrations/supabase/client";

export interface ResolvedPrompt {
  id: string;
  slug: string;
  version: number;
  system: string | null;
  user: string;
}

function render(tpl: string, vars: Record<string, unknown>): string {
  return tpl.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, k) => {
    const v = vars[k];
    return v === undefined || v === null ? "" : String(v);
  });
}

/**
 * Load the active version of a prompt from the registry and render its
 * `{{variables}}`. Throws if the slug is not found. Callers should catch and
 * fall back to a hardcoded prompt for resilience during the migration window.
 */
export async function loadPrompt(
  slug: string,
  variables: Record<string, string | number | boolean | null | undefined> = {},
): Promise<ResolvedPrompt> {
  const { data, error } = await supabase
    .from("ai_prompts")
    .select("id, slug, version, system_prompt, user_template")
    .eq("slug", slug)
    .eq("is_active", true)
    .order("version", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (error) throw new Error(`prompt_load_failed: ${error.message}`);
  if (!data) throw new Error(`prompt_not_found: ${slug}`);
  return {
    id: data.id,
    slug: data.slug,
    version: data.version,
    system: data.system_prompt ? render(data.system_prompt, variables) : null,
    user: render(data.user_template, variables),
  };
}
