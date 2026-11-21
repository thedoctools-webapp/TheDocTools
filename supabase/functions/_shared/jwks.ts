// JWKS/ES256 helpers for OIDC id_token signing (Wave AW).
// Loads the active signing key from public.oauth_signing_keys and signs JWTs
// with ECDSA P-256 (ES256). Falls back to HS256 if no active key is configured.
import { signHs256Jwt } from "./jwt.ts";

function b64url(bytes: Uint8Array | string): string {
  const bin = typeof bytes === "string"
    ? bytes
    : Array.from(bytes).map((b) => String.fromCharCode(b)).join("");
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function pemToArrayBuffer(pem: string): ArrayBuffer {
  const b64 = pem.replace(/-----BEGIN [^-]+-----/, "")
    .replace(/-----END [^-]+-----/, "")
    .replace(/\s+/g, "");
  const bin = atob(b64);
  const buf = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) buf[i] = bin.charCodeAt(i);
  return buf.buffer;
}

export interface ActiveSigningKey {
  kid: string;
  alg: "ES256" | "RS256";
  privateKeyPem: string;
  publicJwk: Record<string, unknown>;
}

export async function getActiveSigningKey(admin: any): Promise<ActiveSigningKey | null> {
  const { data } = await admin.from("oauth_signing_keys")
    .select("kid, alg, private_key_pem, public_jwk")
    .eq("status", "active")
    .order("activated_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (!data) return null;
  return {
    kid: data.kid, alg: data.alg,
    privateKeyPem: data.private_key_pem,
    publicJwk: data.public_jwk,
  };
}

export async function signAsymmetricJwt(
  payload: Record<string, unknown>,
  key: ActiveSigningKey,
): Promise<string> {
  const header = { alg: key.alg, typ: "JWT", kid: key.kid };
  const h = b64url(JSON.stringify(header));
  const p = b64url(JSON.stringify(payload));
  const data = `${h}.${p}`;
  const enc = new TextEncoder();

  if (key.alg === "ES256") {
    const cryptoKey = await crypto.subtle.importKey(
      "pkcs8", pemToArrayBuffer(key.privateKeyPem),
      { name: "ECDSA", namedCurve: "P-256" }, false, ["sign"],
    );
    const sig = await crypto.subtle.sign(
      { name: "ECDSA", hash: "SHA-256" }, cryptoKey, enc.encode(data),
    );
    return `${data}.${b64url(new Uint8Array(sig))}`;
  }
  // RS256
  const cryptoKey = await crypto.subtle.importKey(
    "pkcs8", pemToArrayBuffer(key.privateKeyPem),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = await crypto.subtle.sign(
    "RSASSA-PKCS1-v1_5", cryptoKey, enc.encode(data),
  );
  return `${data}.${b64url(new Uint8Array(sig))}`;
}

export async function signIdTokenBestEffort(
  payload: Record<string, unknown>,
  admin: any,
  fallbackHmacSecret: string | undefined,
): Promise<string> {
  const active = await getActiveSigningKey(admin);
  if (active) return signAsymmetricJwt(payload, active);
  if (!fallbackHmacSecret) throw new Error("id_token_signing_not_configured");
  return signHs256Jwt(payload, fallbackHmacSecret);
}

// Generate a fresh ES256 key pair suitable for storage.
export async function generateEs256KeyPair(): Promise<{
  kid: string;
  publicJwk: Record<string, unknown>;
  privateKeyPem: string;
}> {
  const kp = await crypto.subtle.generateKey(
    { name: "ECDSA", namedCurve: "P-256" }, true, ["sign", "verify"],
  );
  const pubJwk = await crypto.subtle.exportKey("jwk", kp.publicKey);
  const kid = crypto.randomUUID().replace(/-/g, "");
  const pubJwkWithMeta = { ...pubJwk, kid, alg: "ES256", use: "sig" };

  const pkcs8 = new Uint8Array(await crypto.subtle.exportKey("pkcs8", kp.privateKey));
  const b64 = btoa(String.fromCharCode(...pkcs8));
  const pem = "-----BEGIN PRIVATE KEY-----\n" +
    (b64.match(/.{1,64}/g) ?? []).join("\n") +
    "\n-----END PRIVATE KEY-----";
  return { kid, publicJwk: pubJwkWithMeta, privateKeyPem: pem };
}
