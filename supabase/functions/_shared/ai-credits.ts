// AI credits are spent before the paid model call and handed back when the
// call fails. A spend that cannot be confirmed is refused, never assumed.

export type SpendResult = "ok" | "insufficient" | "unavailable";

interface CreditDb {
  rpc(name: string, args: Record<string, unknown>): PromiseLike<{ data: unknown; error: { message?: string } | null }>;
}

export interface SpendInput {
  userId: string;
  amount: number;
  reason: string;
  refId?: string | null;
  /** Give a first-time user the one-off starter balance before spending. */
  starter?: boolean;
}

export async function spendAiCredits(db: CreditDb, input: SpendInput): Promise<SpendResult> {
  try {
    if (input.starter) {
      const { error } = await db.rpc("ensure_ai_starter_credits", { _user_id: input.userId });
      if (error) return "unavailable";
    }
    const { error } = await db.rpc("debit_ai_credits", {
      _user_id: input.userId,
      _amount: input.amount,
      _reason: input.reason,
      _ref_id: input.refId ?? null,
    });
    if (!error) return "ok";
    return String(error.message ?? "").includes("insufficient_credits") ? "insufficient" : "unavailable";
  } catch {
    return "unavailable";
  }
}

/** Returns true when the credits were handed back. */
export async function refundAiCredits(db: CreditDb, input: Omit<SpendInput, "starter">): Promise<boolean> {
  try {
    const { error } = await db.rpc("refund_ai_credits", {
      _user_id: input.userId,
      _amount: input.amount,
      _reason: input.reason,
      _ref_id: input.refId ?? null,
    });
    return !error;
  } catch {
    return false;
  }
}
