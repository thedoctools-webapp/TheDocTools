import { auth, defineMcp } from "@lovable.dev/mcp-js";
import listToolsTool from "./tools/list-tools";
import getProfileTool from "./tools/get-profile";
import listHistoryTool from "./tools/list-history";

// The OAuth issuer MUST be the direct Supabase host, derived from the project
// ref at build time (Vite inlines the literal). The .lovable.cloud proxy URL
// would not match the discovery issuer and mcp-js would reject every token.
const projectRef =
  import.meta.env.VITE_SUPABASE_PROJECT_ID ?? "project-ref-unset";

export default defineMcp({
  name: "doctools-mcp",
  title: "DocTools",
  version: "0.1.0",
  instructions:
    "Tools for DocTools, a browser-based productivity platform with 350+ document/image/data/developer utilities. Use `list_tools` to discover available tools by category or query, `get_profile` to identify the signed-in user, and `list_tool_history` to inspect the user's recent activity. Tool execution runs client-side in the DocTools app for privacy; MCP exposes read-only metadata and user context.",
  auth: auth.oauth.issuer({
    issuer: `https://${projectRef}.supabase.co/auth/v1`,
    acceptedAudiences: "authenticated",
  }),
  tools: [listToolsTool, getProfileTool, listHistoryTool],
});
