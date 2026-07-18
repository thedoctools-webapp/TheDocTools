// Wave A | Client helper for the Enterprise AI Platform gateway.
// All AI features should route through this instead of calling ai-chat/ai-run
// or Lovable AI Gateway directly. Preserves the existing UX (streaming or JSON)
// while ensuring central logging, credit accounting, and future routing land
// for every request.

import { supabase } from "@/integrations/supabase/client";

export interface AiGatewayGenerateInput {
  prompt?: string;
  system?: string;
  model?: string;
  toolSlug?: string;
  metadata?: Record<string, unknown>;
  /** Wave B: resolve prompt from ai_prompts registry by slug. */
  promptSlug?: string;
  promptVersion?: number;
  variables?: Record<string, string | number | boolean | null>;
}

export interface AiGatewayGenerateResult {
  ai_run_id: string;
  text: string;
  usage?: { promptTokens?: number; completionTokens?: number; totalTokens?: number };
  finish_reason?: string;
}

/**
 * One-shot text generation through the AI Platform gateway.
 * Throws with a descriptive message on 402 (credits) / 401 (auth) / 502 (upstream).
 */
export async function aiGatewayGenerate(input: AiGatewayGenerateInput): Promise<AiGatewayGenerateResult> {
  const { data, error } = await supabase.functions.invoke("ai-gateway", {
    body: {
      operation: "generate",
      prompt: input.prompt,
      system: input.system,
      model: input.model,
      tool_slug: input.toolSlug,
      metadata: input.metadata,
      prompt_slug: input.promptSlug,
      prompt_version: input.promptVersion,
      variables: input.variables,
      stream: false,
    },
  });
  if (error) {
    const detail = "context" in error && error.context instanceof Response
      ? await error.context.text().catch(() => error.message)
      : error.message;
    throw new Error(`ai_gateway_failed: ${detail}`);
  }
  return data as AiGatewayGenerateResult;
}

/**
 * Build the streaming endpoint URL for `useChat` / `DefaultChatTransport`.
 * Callers keep control of message shape and rendering.
 */
export function aiGatewayStreamUrl(): string {
  const base = import.meta.env.VITE_SUPABASE_URL as string;
  return `${base}/functions/v1/ai-gateway`;
}
