// Wave AX: DPoP (RFC 9449) proof-of-possession verifier.
// Validates a DPoP header JWT on an incoming request and returns its jkt
// (JWK SHA-256 thumbprint). Records seen jti to prevent replay.
function b64urlDecode(s: string): Uint8Array {
  const pad = s.length % 4 === 0 ? "" : "=".repeat(4 - (s.length % 4));
  const b64 = (s + pad).replace(/-/g, "+").replace(/_/g, "/");
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}
function b64urlEncode(bytes: Uint8Array): string {
  let bin = "";
  for (const b of bytes) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
async function jwkThumbprint(jwk: any): Promise<string> {
  // RFC 7638: canonical members only, sorted.
  const canonical = jwk.kty === "EC"
    ? { crv: jwk.crv, kty: jwk.kty, x: jwk.x, y: jwk.y }
    : jwk.kty === "RSA"
    ? { e: jwk.e, kty: jwk.kty, n: jwk.n }
    : { kty: jwk.kty };
  const json = JSON.stringify(canonical);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(json));
  return b64urlEncode(new Uint8Array(digest));
}

export interface DpopVerifyResult {
  ok: boolean;
  error?: string;
  jkt?: string;
  jti?: string;
}

export async function verifyDpop(opts: {
  header: string | null;
  httpMethod: string;
  httpUrl: string;
  admin: any;
}): Promise<DpopVerifyResult> {
  if (!opts.header) return { ok: false, error: "missing_dpop" };
  const parts = opts.header.split(".");
  if (parts.length !== 3) return { ok: false, error: "malformed_dpop" };
  let header: any, payload: any;
  try {
    header = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[0])));
    payload = JSON.parse(new TextDecoder().decode(b64urlDecode(parts[1])));
  } catch { return { ok: false, error: "malformed_dpop" }; }

  if (header.typ !== "dpop+jwt") return { ok: false, error: "bad_typ" };
  if (!["ES256", "RS256"].includes(header.alg)) return { ok: false, error: "unsupported_alg" };
  if (!header.jwk) return { ok: false, error: "missing_jwk" };
  if (payload.htm?.toUpperCase() !== opts.httpMethod.toUpperCase()) {
    return { ok: false, error: "htm_mismatch" };
  }
  if (payload.htu !== opts.httpUrl) return { ok: false, error: "htu_mismatch" };
  const now = Math.floor(Date.now() / 1000);
  if (Math.abs(now - (payload.iat ?? 0)) > 300) return { ok: false, error: "stale_iat" };
  if (!payload.jti) return { ok: false, error: "missing_jti" };

  // Verify signature using the embedded JWK.
  const alg = header.alg === "ES256"
    ? { name: "ECDSA", namedCurve: "P-256", hash: "SHA-256" }
    : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  let cryptoKey: CryptoKey;
  try {
    cryptoKey = await crypto.subtle.importKey("jwk", header.jwk, alg as any, false, ["verify"]);
  } catch { return { ok: false, error: "bad_jwk" }; }
  const data = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
  const sig = b64urlDecode(parts[2]);
  const verifyAlg = header.alg === "ES256"
    ? { name: "ECDSA", hash: "SHA-256" }
    : "RSASSA-PKCS1-v1_5";
  const valid = await crypto.subtle.verify(verifyAlg as any, cryptoKey, sig, data);
  if (!valid) return { ok: false, error: "bad_signature" };

  const jkt = await jwkThumbprint(header.jwk);

  // Replay prevention: reject if jti has been seen within TTL.
  const { data: seen } = await opts.admin.from("oauth_dpop_nonces")
    .select("id").eq("jti", payload.jti).maybeSingle();
  if (seen) return { ok: false, error: "replay_detected", jkt };
  await opts.admin.from("oauth_dpop_nonces").insert({
    jti: payload.jti, jkt,
    expires_at: new Date(Date.now() + 300 * 1000).toISOString(),
  });

  return { ok: true, jkt, jti: payload.jti };
}
