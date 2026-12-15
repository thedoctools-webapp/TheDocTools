// Records an AI run before the paid model call. The daily cap counts these
// records, so a request whose record cannot be written is never sent.

export interface AiRunRecord {
  user_id: string;
  tool_id: string | null;
  prompt_id: string | null;
  model: string;
  input: unknown;
  cost_credits: number;
}

interface RunWriter {
  from(table: string): {
    insert(row: Record<string, unknown>): {
      select(columns: string): {
        single(): PromiseLike<{ data: { id?: unknown } | null; error: unknown }>;
      };
    };
  };
}

/** Tool and prompt labels come from the caller; a label that names nothing is dropped, not trusted. */
export function withoutCallerLabels(record: AiRunRecord): AiRunRecord {
  return { ...record, tool_id: null, prompt_id: null };
}

export async function recordAiRunBeforeCall(
  supabase: RunWriter,
  record: AiRunRecord,
): Promise<string | null> {
  const attempts = record.tool_id || record.prompt_id ? [record, withoutCallerLabels(record)] : [record];
  for (const row of attempts) {
    const { data, error } = await supabase
      .from("ai_runs")
      .insert({ ...row, status: "streaming" })
      .select("id")
      .single();
    if (!error && data?.id) return String(data.id);
  }
  return null;
}
