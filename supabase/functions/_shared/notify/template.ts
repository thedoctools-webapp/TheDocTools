// Notification template engine (shared by workers).
// Safe substitution only: {{var}}, {{#if var}}...{{/if}}, {{#unless var}}...{{/unless}}.
// No code execution, no eval, no arbitrary property access beyond dotted paths.

export interface RenderResult {
  subject: string | null;
  text: string | null;
  html: string | null;
  payload: Record<string, unknown>;
  missing: string[];
}

const PATH = /^[A-Za-z0-9_.]+$/;

export function lookup(vars: Record<string, unknown>, path: string): unknown {
  if (!PATH.test(path)) return undefined;
  return path.split(".").reduce<unknown>((acc, key) => {
    if (acc == null || typeof acc !== "object") return undefined;
    if (key === "__proto__" || key === "constructor" || key === "prototype") return undefined;
    return (acc as Record<string, unknown>)[key];
  }, vars);
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function truthy(v: unknown): boolean {
  if (Array.isArray(v)) return v.length > 0;
  return Boolean(v) && v !== "0";
}

export function renderString(
  template: string,
  vars: Record<string, unknown>,
  opts: { html?: boolean; missing?: string[] } = {},
): string {
  let out = template;

  // Conditional blocks (single level, repeated until stable).
  for (let pass = 0; pass < 4; pass++) {
    const before = out;
    out = out.replace(
      /\{\{#(if|unless)\s+([A-Za-z0-9_.]+)\s*\}\}([\s\S]*?)\{\{\/\1\}\}/g,
      (_m, kind: string, path: string, body: string) => {
        const on = truthy(lookup(vars, path));
        return (kind === "if" ? on : !on) ? body : "";
      },
    );
    if (out === before) break;
  }

  // Variables.
  out = out.replace(/\{\{\s*([A-Za-z0-9_.]+)\s*\}\}/g, (_m, path: string) => {
    const v = lookup(vars, path);
    if (v === undefined || v === null) {
      opts.missing?.push(path);
      return "";
    }
    const s = typeof v === "object" ? JSON.stringify(v) : String(v);
    return opts.html ? escapeHtml(s) : s;
  });

  return out;
}

export interface TemplateVersionRow {
  subject: string | null;
  body_text: string | null;
  body_html: string | null;
  payload: Record<string, unknown> | null;
}

export function renderVersion(
  version: TemplateVersionRow,
  vars: Record<string, unknown>,
): RenderResult {
  const missing: string[] = [];
  const payloadRaw = JSON.stringify(version.payload ?? {});
  return {
    subject: version.subject ? renderString(version.subject, vars, { missing }) : null,
    text: version.body_text ? renderString(version.body_text, vars, { missing }) : null,
    html: version.body_html ? renderString(version.body_html, vars, { html: true, missing }) : null,
    payload: JSON.parse(renderString(payloadRaw, vars, { missing })) as Record<string, unknown>,
    missing: [...new Set(missing)],
  };
}

/** Extract every declared variable path used in a template body. */
export function extractVariables(...parts: Array<string | null | undefined>): string[] {
  const found = new Set<string>();
  for (const part of parts) {
    if (!part) continue;
    for (const m of part.matchAll(/\{\{\s*#?(?:if|unless)?\s*([A-Za-z0-9_.]+)\s*\}\}/g)) {
      found.add(m[1]);
    }
  }
  return [...found];
}
