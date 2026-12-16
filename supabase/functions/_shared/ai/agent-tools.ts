// Wave H | Built-in tools available to the agent runtime.
//
// Each tool is a plain AI SDK `tool()` factory that closes over a
// SupabaseClient (service role) and the caller's user id. Tools are
// authorized centrally by `ai_agents.allowed_tools`; the runtime only
// wires up tools whose slugs appear in that array.

import { tool } from "npm:ai@4.3.19";
import { z } from "npm:zod@3.23.8";
import type { SupabaseClient } from "https://esm.sh/@supabase/supabase-js@2";
import { retrieveContext } from "./rag.ts";
import { readTextCapped, safeFetch } from "../ssrf.ts";

export interface AgentToolContext {
  admin: SupabaseClient;
  apiKey: string;
  userId: string;
  tenantId: string | null;
  isPlatformAdmin: boolean;
}

/** knowledge_search: RAG lookup against an ai_knowledge_collections slug. */
export function knowledgeSearchTool(ctx: AgentToolContext) {
  return tool({
    description:
      "Search the knowledge base for facts, docs, or policies. Returns numbered snippets with source titles. Use this before answering factual questions.",
    inputSchema: z.object({
      collection_slug: z
        .string()
        .describe("Slug of the ai_knowledge_collections collection to search."),
      query: z.string().describe("Natural-language question or phrase."),
      top_k: z.number().int().min(1).max(10).optional().default(5),
    }),
    execute: async ({ collection_slug, query, top_k }) => {
      try {
        const r = await retrieveContext(ctx.admin, ctx.apiKey, {
          collection_slug,
          query,
          top_k,
        }, { userId: ctx.userId, isPlatformAdmin: ctx.isPlatformAdmin });
        return {
          collection_id: r.collection_id,
          count: r.chunks.length,
          chunks: r.chunks.map((c) => ({
            title: c.title,
            similarity: c.similarity,
            content: c.content,
          })),
        };
      } catch (err) {
        return { error: err instanceof Error ? err.message : String(err) };
      }
    },
  });
}

/** http_fetch: bounded, safe GET against public HTTPS URLs. */
export function httpFetchTool(_ctx: AgentToolContext) {
  return tool({
    description:
      "Fetch a public HTTPS URL and return its text body (truncated to 8000 chars). Only GET is supported. Do not use for private or internal hosts.",
    inputSchema: z.object({
      url: z.string().url(),
    }),
    execute: async ({ url }) => {
      try {
        const u = new URL(url);
        if (u.protocol !== "https:") return { error: "https_required" };
        // Web pages only: the standard port, no sign-in details in the address.
        if (u.port !== "" && u.port !== "443") return { error: "port_not_allowed" };
        if (u.username || u.password) return { error: "credentials_in_url_not_allowed" };
        // Private, loopback and metadata addresses in every spelling are refused,
        // and redirects are not followed (a public page could point inward).
        const res = await safeFetch(u.toString(), { method: "GET" }, { timeoutMs: 8000, maxBytes: 2_000_000 });
        const kind = (res.headers.get("content-type") ?? "").toLowerCase();
        if (kind && !/^(text\/|application\/(json|xml|xhtml\+xml|[\w.-]+\+(json|xml)))/.test(kind)) {
          await res.body?.cancel().catch(() => {});
          return { error: "not_a_text_page", status: res.status };
        }
        // Stop reading at the limit even when the server declares no length.
        const text = (await readTextCapped(res, 200_000)).slice(0, 8000);
        return { status: res.status, url: u.toString(), text };
      } catch (err) {
        return { error: err instanceof Error ? err.message : String(err) };
      }
    },
  });
}

/** list_recent_executions: give the agent visibility into the caller's history. */
export function listRecentExecutionsTool(ctx: AgentToolContext) {
  return tool({
    description:
      "List the caller's 10 most recent tool executions with status and tool slug. Useful for referring back to prior runs.",
    inputSchema: z.object({}).strict(),
    execute: async () => {
      const { data, error } = await ctx.admin
        .from("executions")
        .select("id, tool_slug, status, created_at")
        .eq("user_id", ctx.userId)
        .order("created_at", { ascending: false })
        .limit(10);
      if (error) return { error: error.message };
      return { executions: data ?? [] };
    },
  });
}

/** memory_remember: store or update a long-term memory scoped to (agent, user). */
export function memoryRememberTool(ctx: AgentToolContext & { agentId: string }) {
  return tool({
    description:
      "Save a durable fact about the user or task so future runs of this agent can recall it. Use short, factual keys (e.g. 'preferred_name', 'timezone', 'project:acme:goal'). Overwrites the same key.",
    inputSchema: z.object({
      key: z.string().min(1).max(120),
      value: z.string().min(1).max(2000),
      importance: z.number().int().min(1).max(5).optional(),
    }),
    execute: async ({ key, value, importance }) => {
      const { error } = await ctx.admin.from("ai_agent_memory").upsert({
        agent_id: ctx.agentId,
        user_id: ctx.userId,
        memory_key: key,
        memory_value: value,
        importance: importance ?? 1,
        last_accessed_at: new Date().toISOString(),
      }, { onConflict: "agent_id,user_id,memory_key" });
      if (error) return { ok: false, error: error.message };
      return { ok: true, key };
    },
  });
}

/** memory_recall: fetch previously stored memories for this (agent, user). */
export function memoryRecallTool(ctx: AgentToolContext & { agentId: string }) {
  return tool({
    description:
      "Look up previously saved memories for this user. Returns top matches by importance and recency. Prefer this over asking the user again.",
    inputSchema: z.object({
      key_prefix: z.string().optional().describe("Optional exact prefix match on memory keys."),
      limit: z.number().int().min(1).max(20).optional(),
    }),
    execute: async ({ key_prefix, limit }) => {
      let q = ctx.admin.from("ai_agent_memory")
        .select("memory_key, memory_value, importance, last_accessed_at")
        .eq("agent_id", ctx.agentId)
        .eq("user_id", ctx.userId)
        .order("importance", { ascending: false })
        .order("last_accessed_at", { ascending: false })
        .limit(limit ?? 10);
      if (key_prefix) q = q.like("memory_key", `${key_prefix}%`);
      const { data, error } = await q;
      if (error) return { error: error.message };
      return { memories: data ?? [] };
    },
  });
}

const REGISTRY = {
  knowledge_search: knowledgeSearchTool,
  http_fetch: httpFetchTool,
  list_recent_executions: listRecentExecutionsTool,
  memory_remember: memoryRememberTool as (ctx: AgentToolContext) => ReturnType<typeof tool>,
  memory_recall: memoryRecallTool as (ctx: AgentToolContext) => ReturnType<typeof tool>,
} as const;

export type AgentToolSlug = keyof typeof REGISTRY;

export const AGENT_TOOL_CATALOG: Array<{
  slug: AgentToolSlug;
  label: string;
  description: string;
}> = [
  {
    slug: "knowledge_search",
    label: "Knowledge search",
    description: "RAG lookup against ai_knowledge_collections.",
  },
  {
    slug: "http_fetch",
    label: "HTTP fetch",
    description: "Fetch a public HTTPS URL (GET, 8s timeout).",
  },
  {
    slug: "list_recent_executions",
    label: "Recent executions",
    description: "List the caller's 10 most recent tool executions.",
  },
  {
    slug: "memory_remember",
    label: "Remember fact",
    description: "Persist a long-term memory scoped to (agent, user).",
  },
  {
    slug: "memory_recall",
    label: "Recall memories",
    description: "Read back previously saved (agent, user) memories.",
  },
];

/** Build the AI SDK tools object for the tool slugs the agent is allowed to use. */
export function buildAgentTools(
  allowed: string[],
  ctx: AgentToolContext & { agentId?: string },
): Record<string, ReturnType<typeof tool>> {
  const out: Record<string, ReturnType<typeof tool>> = {};
  for (const slug of allowed) {
    const factory = REGISTRY[slug as AgentToolSlug];
    if (!factory) continue;
    // Memory tools need agentId; skip silently if agent context is missing.
    if ((slug === "memory_remember" || slug === "memory_recall") && !ctx.agentId) continue;
    out[slug] = factory(ctx as AgentToolContext & { agentId: string });
  }
  return out;
}
