// DocTools server SDK for Node 18+.
// Verifies incoming OAuth access tokens two ways:
//   1. Local JWT verify against JWKS (fast path, ES256 / RS256).
//   2. RFC 7662 introspection (fallback for opaque tokens).
// JWKS is cached in-process with kid-based rotation.
//
// Uses only WebCrypto + fetch (no external deps).

const ISSUER = process.env.DOCTOOLS_ISSUER ?? "https://thedoctools.lovable.app";

/** @type {{ keys: any[], fetchedAt: number } | null} */
let jwksCache = null;
const JWKS_TTL_MS = 5 * 60 * 1000;

function b64uToBuf(s) {
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  while (s.length % 4) s += "=";
  return Uint8Array.from(atob(s), (c) => c.charCodeAt(0));
}

async function loadJwks(force = false) {
  if (!force && jwksCache && Date.now() - jwksCache.fetchedAt < JWKS_TTL_MS) return jwksCache.keys;
  const res = await fetch(`${ISSUER}/oauth-jwks`);
  if (!res.ok) throw new Error(`JWKS fetch failed: ${res.status}`);
  const json = await res.json();
  jwksCache = { keys: json.keys ?? [], fetchedAt: Date.now() };
  return jwksCache.keys;
}

async function importJwk(jwk) {
  const alg = jwk.alg === "ES256"
    ? { name: "ECDSA", namedCurve: "P-256" }
    : { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" };
  return crypto.subtle.importKey("jwk", jwk, alg, false, ["verify"]);
}

/**
 * Verify a DocTools access token. Returns the parsed claims on success.
 * @param {string} token
 * @param {{ audience?: string, requiredScope?: string }} [opts]
 */
export async function verifyAccessToken(token, opts = {}) {
  const parts = token.split(".");
  // Opaque token — use introspection.
  if (parts.length !== 3) return introspect(token, opts);

  const [h, p, s] = parts;
  const header = JSON.parse(new TextDecoder().decode(b64uToBuf(h)));
  const payload = JSON.parse(new TextDecoder().decode(b64uToBuf(p)));

  let keys = await loadJwks();
  let jwk = keys.find((k) => k.kid === header.kid) ?? keys[0];
  if (!jwk) {
    keys = await loadJwks(true);
    jwk = keys.find((k) => k.kid === header.kid) ?? keys[0];
  }
  if (!jwk) throw new Error("No signing key available");

  const key = await importJwk(jwk);
  const data = new TextEncoder().encode(`${h}.${p}`);
  const sig = b64uToBuf(s);
  const algo = header.alg === "ES256" ? { name: "ECDSA", hash: "SHA-256" } : "RSASSA-PKCS1-v1_5";
  const ok = await crypto.subtle.verify(algo, key, sig, data);
  if (!ok) throw new Error("Signature verification failed");

  const now = Math.floor(Date.now() / 1000);
  if (payload.exp && now >= payload.exp) throw new Error("Token expired");
  if (payload.iss && payload.iss !== ISSUER) throw new Error(`Bad issuer: ${payload.iss}`);
  if (opts.audience && payload.aud && payload.aud !== opts.audience) {
    throw new Error(`Bad audience: ${payload.aud}`);
  }
  if (opts.requiredScope) {
    const scopes = String(payload.scope ?? "").split(" ");
    if (!scopes.includes(opts.requiredScope)) throw new Error(`Missing scope ${opts.requiredScope}`);
  }
  return payload;
}

/** RFC 7662 introspection fallback (opaque tokens). */
export async function introspect(token, opts = {}) {
  const res = await fetch(`${ISSUER}/oauth-introspect`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ token }).toString(),
  });
  if (!res.ok) throw new Error(`Introspection failed: ${res.status}`);
  const json = await res.json();
  if (!json.active) throw new Error("Token inactive");
  if (opts.requiredScope) {
    const scopes = String(json.scope ?? "").split(" ");
    if (!scopes.includes(opts.requiredScope)) throw new Error(`Missing scope ${opts.requiredScope}`);
  }
  return json;
}

/** Express / Connect middleware. */
export function requireDocToolsAuth(opts = {}) {
  return async (req, res, next) => {
    const h = req.headers.authorization ?? "";
    const [scheme, token] = h.split(" ");
    if (scheme?.toLowerCase() !== "bearer" || !token) {
      res.status(401).json({ error: "missing_token" });
      return;
    }
    try {
      req.doctools = await verifyAccessToken(token, opts);
      next();
    } catch (e) {
      res.status(401).json({ error: "invalid_token", detail: String(e?.message ?? e) });
    }
  };
}
