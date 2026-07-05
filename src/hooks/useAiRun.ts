// React hook for the Lovable AI Gateway via the `ai-run` edge function.
// Handles streaming Server-Sent Events, credit exhaustion, and rate limits.
import { useCallback, useRef, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";

export interface AiMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

interface RunOpts {
  model?: string;
  tool_id?: string;
  prompt_id?: string;
  onDelta?: (delta: string) => void;
  onDone?: (full: string) => void;
}

const FN_URL = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/ai-run`;
const APIKEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

export function useAiRun() {
  const [streaming, setStreaming] = useState(false);
  const [output, setOutput] = useState("");
  const abortRef = useRef<AbortController | null>(null);

  const run = useCallback(async (messages: AiMessage[], opts: RunOpts = {}) => {
    const { data: sess } = await supabase.auth.getSession();
    const token = sess.session?.access_token;
    if (!token) {
      toast.error("Please sign in to use AI tools");
      return;
    }

    setStreaming(true);
    setOutput("");
    abortRef.current?.abort();
    const ctrl = new AbortController();
    abortRef.current = ctrl;

    try {
      const res = await fetch(FN_URL, {
        method: "POST",
        headers: {
          "content-type": "application/json",
          Authorization: `Bearer ${token}`,
          apikey: APIKEY,
        },
        body: JSON.stringify({
          messages,
          model: opts.model,
          tool_id: opts.tool_id,
          prompt_id: opts.prompt_id,
          stream: true,
        }),
        signal: ctrl.signal,
      });

      if (res.status === 402) {
        toast.error("Out of AI credits. Upgrade or wait for daily refill.");
        return;
      }
      if (res.status === 429) {
        toast.error("Rate limited. Please try again in a moment.");
        return;
      }
      if (!res.ok || !res.body) {
        toast.error("AI request failed");
        return;
      }

      const reader = res.body.getReader();
      const decoder = new TextDecoder();
      let buf = "";
      let full = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        buf += decoder.decode(value, { stream: true });

        let idx: number;
        while ((idx = buf.indexOf("\n")) !== -1) {
          const line = buf.slice(0, idx).trim();
          buf = buf.slice(idx + 1);
          if (!line.startsWith("data:")) continue;
          const payload = line.slice(5).trim();
          if (payload === "[DONE]") continue;
          try {
            const j = JSON.parse(payload);
            const delta: string | undefined = j?.choices?.[0]?.delta?.content;
            if (delta) {
              full += delta;
              setOutput(full);
              opts.onDelta?.(delta);
            }
          } catch {
            // ignore malformed chunk
          }
        }
      }
      opts.onDone?.(full);
      return full;
    } catch (e: any) {
      if (e.name !== "AbortError") toast.error(e.message ?? "AI error");
    } finally {
      setStreaming(false);
    }
  }, []);

  const cancel = useCallback(() => abortRef.current?.abort(), []);

  return { run, cancel, streaming, output };
}
