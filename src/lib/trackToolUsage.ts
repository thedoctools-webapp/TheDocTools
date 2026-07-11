import { supabase } from "@/integrations/supabase/client";

// Fire-and-forget usage insert.
// | Uses getSession() (local storage read, no network) instead of getUser()
//   (network round-trip) | eliminates ~40ms on tool hot paths.
// | Never awaited by the caller; failures are swallowed to avoid blocking the tool.
export const trackToolUsage = (toolName: string): void => {
  void (async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      await supabase.from("tool_usage").insert({
        tool_name: toolName,
        user_id: session?.user?.id ?? null,
      });
    } catch {
      // Telemetry must never break a tool run.
    }
  })();
};
