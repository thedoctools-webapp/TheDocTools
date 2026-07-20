// Wave AD: per-tool AI credit costs.
// Maps tool href -> credits consumed per run. Only AI-powered tools are listed.
// ToolCard renders a credit-meter badge when a tool appears here.

export const AI_TOOL_COSTS: Record<string, number> = {
  "/ai/summarize": 1,
  "/ai/rewrite": 1,
  "/ai/translate": 1,
  "/ai/extract": 2,
  "/ai/chat": 1,
  "/ai/agents": 2,
  "/batch-pdf-renamer": 1,
};

export function getAiCost(href: string): number | undefined {
  if (AI_TOOL_COSTS[href] != null) return AI_TOOL_COSTS[href];
  if (href.startsWith("/ai/")) return 1;
  return undefined;
}
