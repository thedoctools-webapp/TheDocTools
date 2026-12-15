// Wave K | External MCP server federation for the agent runtime.
//
// Speaks MCP over Streamable HTTP (JSON-RPC 2.0). We keep this dependency-free
// so it works on Deno without pulling the full MCP SDK.
//
// - `listMcpTools(server)` -> initialize + tools/list
// - `callMcpTool(server, name, args)` -> tools/call
// - `buildMcpAgentTools(servers, allowedByServer)` returns AI SDK `tool()`
//   entries namespaced `mcp__<serverSlug>__<toolName>`.

import { tool } from "npm:ai@4.3.19";
import { z } from "npm:zod@3.23.8";
import { safeFetch } from "../ssrf.ts";

export interface McpServerRow {
  id: string;
  slug: string;
  name: string;
  url: string;
  auth_header_name: string | null;
  auth_token: string | null;
  allowed_tools: string[] | null;
  is_active: boolean;
  tenant_id: string | null;
}

export interface McpToolDescriptor {
  name: string;
  description?: string;
  inputSchema?: unknown;
}

const REQUIRED_ACCEPT = "application/json, text/event-stream";

function mcpHeaders(server: McpServerRow): HeadersInit {
  const h: Record<string, string> = {
    "Content-Type": "application/json",
    Accept: REQUIRED_ACCEPT,
  };
  if (server.auth_header_name && server.auth_token) {
    h[server.auth_header_name] = server.auth_token;
  }
  return h;
}

async function parseMcpResponse(res: Response): Promise<unknown> {
  const ct = res.headers.get("content-type") ?? "";
  const raw = await res.text();
  if (ct.includes("text/event-stream")) {
    // Take the last `data:` frame — simplest correct handling for one-shot calls.
    let last = "";
    for (const line of raw.split("\n")) {
      if (line.startsWith("data:")) last = line.slice(5).trim();
    }
    if (!last) throw new Error(`empty_sse_response: ${raw.slice(0, 200)}`);
    return JSON.parse(last);
  }
  return raw ? JSON.parse(raw) : null;
}

async function rpc(server: McpServerRow, method: string, params: unknown): Promise<unknown> {
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), 15000);
  try {
    const res = await safeFetch(server.url, {
      method: "POST",
      headers: mcpHeaders(server),
      body: JSON.stringify({ jsonrpc: "2.0", id: crypto.randomUUID(), method, params }),
      signal: ac.signal,
    });
    if (!res.ok) {
      const text = await res.text().catch(() => "");
      throw new Error(`mcp_http_${res.status}: ${text.slice(0, 200)}`);
    }
    const body = (await parseMcpResponse(res)) as { result?: unknown; error?: { message: string } };
    if (body && typeof body === "object" && "error" in body && body.error) {
      throw new Error(`mcp_error: ${body.error.message}`);
    }
    return (body as { result?: unknown })?.result ?? null;
  } finally {
    clearTimeout(timer);
  }
}

export async function listMcpTools(server: McpServerRow): Promise<McpToolDescriptor[]> {
  // Best-effort initialize; some servers require it before tools/list.
  await rpc(server, "initialize", {
    protocolVersion: "2025-06-18",
    capabilities: {},
    clientInfo: { name: "thedoctools-agent", version: "1.0.0" },
  }).catch(() => undefined);
  const result = (await rpc(server, "tools/list", {})) as { tools?: McpToolDescriptor[] } | null;
  return result?.tools ?? [];
}

export async function callMcpTool(
  server: McpServerRow,
  toolName: string,
  args: Record<string, unknown>,
): Promise<unknown> {
  return await rpc(server, "tools/call", { name: toolName, arguments: args });
}

/** Convert an MCP tool's JSON Schema (best-effort) into a permissive Zod schema. */
function toZod(schema: unknown): z.ZodTypeAny {
  if (!schema || typeof schema !== "object") return z.object({}).passthrough();
  const s = schema as { type?: string; properties?: Record<string, unknown>; required?: string[] };
  if (s.type !== "object" || !s.properties) return z.object({}).passthrough();
  const shape: Record<string, z.ZodTypeAny> = {};
  const required = new Set(s.required ?? []);
  for (const [key, propRaw] of Object.entries(s.properties)) {
    const prop = (propRaw ?? {}) as { type?: string; description?: string };
    let zt: z.ZodTypeAny;
    switch (prop.type) {
      case "string": zt = z.string(); break;
      case "number":
      case "integer": zt = z.number(); break;
      case "boolean": zt = z.boolean(); break;
      case "array": zt = z.array(z.any()); break;
      default: zt = z.any();
    }
    if (prop.description) zt = zt.describe(prop.description);
    shape[key] = required.has(key) ? zt : zt.optional();
  }
  return z.object(shape).passthrough();
}

/**
 * Build namespaced AI SDK tools for every allowed MCP tool across servers.
 * Namespacing prevents collisions between servers and with built-in tools.
 */
export async function buildMcpAgentTools(
  servers: McpServerRow[],
): Promise<{
  tools: Record<string, ReturnType<typeof tool>>;
  errors: Array<{ server: string; error: string }>;
  connected: Array<{ server: string; tool_count: number }>;
}> {
  const out: Record<string, ReturnType<typeof tool>> = {};
  const errors: Array<{ server: string; error: string }> = [];
  const connected: Array<{ server: string; tool_count: number }> = [];

  for (const server of servers) {
    if (!server.is_active) continue;
    try {
      const discovered = await listMcpTools(server);
      const allow = new Set((server.allowed_tools ?? []).filter(Boolean));
      const filtered = allow.size > 0
        ? discovered.filter((t) => allow.has(t.name))
        : discovered;
      for (const desc of filtered) {
        const key = `mcp__${server.slug}__${desc.name}`.replace(/[^A-Za-z0-9_]/g, "_");
        out[key] = tool({
          description: desc.description ?? `MCP tool ${desc.name} on ${server.name}.`,
          inputSchema: toZod(desc.inputSchema),
          execute: async (args) => {
            try {
              const result = await callMcpTool(server, desc.name, args as Record<string, unknown>);
              return result ?? { ok: true };
            } catch (err) {
              return { error: err instanceof Error ? err.message : String(err) };
            }
          },
        });
      }
      connected.push({ server: server.slug, tool_count: filtered.length });
    } catch (err) {
      errors.push({
        server: server.slug,
        error: err instanceof Error ? err.message : String(err),
      });
    }
  }

  return { tools: out, errors, connected };
}
