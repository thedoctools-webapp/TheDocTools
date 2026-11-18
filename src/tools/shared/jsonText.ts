/** Parse a JSON string once and return the parsed value or a readable syntax error. */
export function parseJsonText(input: string): { ok: true; value: unknown } | { ok: false; message: string } {
  try {
    return { ok: true, value: JSON.parse(input) as unknown };
  } catch (error) {
    return {
      ok: false,
      message: error instanceof Error ? error.message : "The input is not valid JSON.",
    };
  }
}