// Reads a JSON request body and stops at a size limit. The declared length can
// be missing or wrong, so the bytes are counted while reading.
export type CappedJson =
  | { ok: true; value: unknown; bytes: number }
  | { ok: false; reason: "too_large" | "invalid_json" };

// The host does not answer until an unread body has been taken off the wire, so
// an oversized body is read and thrown away (never kept) up to this ceiling.
const DISCARD_CEILING_BYTES = 16 * 1024 * 1024;

export async function readJsonCapped(req: Request, maxBytes: number): Promise<CappedJson> {
  const reader = req.body?.getReader();
  if (!reader) return { ok: false, reason: "invalid_json" };
  const declaredTooLarge = Number(req.headers.get("content-length") ?? "0") > maxBytes;
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let tooLarge = declaredTooLarge;
  while (true) {
    const { value, done } = await reader.read();
    if (done || !value) break;
    bytes += value.length;
    if (bytes > maxBytes) {
      tooLarge = true;
      chunks.length = 0;
    }
    if (bytes > DISCARD_CEILING_BYTES) {
      await reader.cancel().catch(() => {});
      break;
    }
    if (!tooLarge) chunks.push(value);
  }
  if (tooLarge) return { ok: false, reason: "too_large" };
  const joined = new Uint8Array(bytes);
  let at = 0;
  for (const chunk of chunks) { joined.set(chunk, at); at += chunk.length; }
  try {
    return { ok: true, value: JSON.parse(new TextDecoder().decode(joined)), bytes };
  } catch {
    return { ok: false, reason: "invalid_json" };
  }
}
