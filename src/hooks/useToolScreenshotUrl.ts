import { useQuery } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

const BUCKET = "tool-screenshots";
const LINK_SECONDS = 60;

function storagePath(reference: string | null | undefined): string | null {
  if (!reference || /^(https?:|data:|blob:)/i.test(reference)) return null;
  const path = reference.replace(new RegExp(`^${BUCKET}/`), "").replace(/^\/+/, "");
  return path || null;
}

/** Signs the current object only while its published tool still references it. */
export function useToolScreenshotUrl(reference: string | null | undefined): string | null {
  const path = storagePath(reference);
  const { data } = useQuery({
    queryKey: ["tool-screenshot", path],
    enabled: Boolean(path),
    queryFn: async () => {
      const { data, error } = await supabase.storage.from(BUCKET).createSignedUrl(path!, LINK_SECONDS);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 30_000,
    refetchInterval: 45_000,
    retry: false,
  });

  if (!reference) return null;
  return path ? data ?? null : reference;
}
