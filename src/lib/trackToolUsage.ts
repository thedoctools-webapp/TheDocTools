import { supabase } from "@/integrations/supabase/client";

export const trackToolUsage = async (toolName: string) => {
  const { data: { user } } = await supabase.auth.getUser();

  await supabase.from("tool_usage").insert({
    tool_name: toolName,
    user_id: user?.id ?? null,
  });
};
