// Sensitive-param encryption for Execution Engine (Wave 8).
// Server-side symmetric encryption for parameters marked `sensitive` in the
// tool registry. Uses AES-256-GCM with a key from EXECUTION_PARAM_ENC_KEY
// (32-byte base64). Falls back to no-op if key is absent (dev only).

const KEY_B64 = Deno.env.get("EXECUTION_PARAM_ENC_KEY");

async function getKey(): Promise<CryptoKey | null> {
  if (!KEY_B64) return null;
  const raw = Uint8Array.from(atob(KEY_B64), (c) => c.charCodeAt(0));
  if (raw.byteLength !== 32) throw new Error("EXECUTION_PARAM_ENC_KEY must decode to 32 bytes");
  return await crypto.subtle.importKey("raw", raw, "AES-GCM", false, ["encrypt", "decrypt"]);
}

export async function encryptValue(plain: string): Promise<string> {
  const key = await getKey();
  if (!key) return `plain:${plain}`;
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, new TextEncoder().encode(plain)));
  const buf = new Uint8Array(iv.length + ct.length);
  buf.set(iv, 0); buf.set(ct, iv.length);
  return `enc:v1:${btoa(String.fromCharCode(...buf))}`;
}

export async function decryptValue(cipher: string): Promise<string> {
  if (cipher.startsWith("plain:")) return cipher.slice(6);
  if (!cipher.startsWith("enc:v1:")) return cipher;
  const key = await getKey();
  if (!key) throw new Error("Missing EXECUTION_PARAM_ENC_KEY to decrypt");
  const buf = Uint8Array.from(atob(cipher.slice(7)), (c) => c.charCodeAt(0));
  const iv = buf.slice(0, 12);
  const ct = buf.slice(12);
  const pt = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct);
  return new TextDecoder().decode(pt);
}

/** Encrypt all params whose dotted path is listed in `sensitiveFields`. */
export async function encryptSensitiveParams(
  params: Record<string, unknown>,
  sensitiveFields: string[] = [],
): Promise<Record<string, unknown>> {
  if (!sensitiveFields.length) return params;
  const out = structuredClone(params);
  for (const path of sensitiveFields) {
    const parts = path.split(".");
    let cur: any = out;
    for (let i = 0; i < parts.length - 1; i++) cur = cur?.[parts[i]];
    const leaf = parts[parts.length - 1];
    if (cur && typeof cur[leaf] === "string") {
      cur[leaf] = await encryptValue(cur[leaf]);
    }
  }
  return out;
}
