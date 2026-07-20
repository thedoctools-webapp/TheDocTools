/* Sign in with DocTools - Firefox / Safari popup (WebExtensions).
 * Uses the standard `browser.*` namespace, with a chrome shim for Safari builds. */
const api = (typeof browser !== "undefined" ? browser : chrome);

const ISSUER = "https://thedoctools.lovable.app";
const AUTHORIZE_PATH = "/oauth/authorize";
const TOKEN_ENDPOINT =
  "https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/oauth-token";

const $ = (id) => document.getElementById(id);
const setStatus = (msg, cls = "") => {
  const el = $("status");
  el.textContent = msg;
  el.className = "status " + cls;
};

function b64url(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
function randomString(len) {
  const arr = new Uint8Array(len);
  crypto.getRandomValues(arr);
  return b64url(arr);
}
async function sha256(str) {
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(str));
  return b64url(new Uint8Array(buf));
}

// Wrap promise/callback identity API so Firefox + Safari + Chrome all work.
function launchWebAuthFlow(details) {
  return new Promise((resolve, reject) => {
    try {
      const p = api.identity.launchWebAuthFlow(details, (url) => {
        const err = api.runtime && api.runtime.lastError;
        if (err) return reject(new Error(err.message));
        resolve(url);
      });
      if (p && typeof p.then === "function") p.then(resolve, reject);
    } catch (e) { reject(e); }
  });
}

async function load() {
  const stored = await api.storage.local.get(["clientId", "scope", "tokens"]);
  if (stored.clientId) $("clientId").value = stored.clientId;
  if (stored.scope) $("scope").value = stored.scope;
  if (stored.tokens?.access_token) setStatus("Signed in. Token stored locally.", "ok");
}

async function signIn() {
  const clientId = $("clientId").value.trim();
  const scope = $("scope").value.trim() || "openid profile email";
  if (!clientId) return setStatus("Enter a Client ID.", "err");

  const redirectUri = api.identity.getRedirectURL
    ? api.identity.getRedirectURL("cb")
    : `https://${api.runtime.id}.extensions.allizom.org/cb`;
  const verifier = randomString(48);
  const challenge = await sha256(verifier);
  const state = randomString(24);
  const nonce = randomString(24);

  await api.storage.local.set({ clientId, scope });

  const url =
    ISSUER + AUTHORIZE_PATH +
    "?response_type=code" +
    "&client_id=" + encodeURIComponent(clientId) +
    "&redirect_uri=" + encodeURIComponent(redirectUri) +
    "&scope=" + encodeURIComponent(scope) +
    "&state=" + encodeURIComponent(state) +
    "&nonce=" + encodeURIComponent(nonce) +
    "&code_challenge=" + encodeURIComponent(challenge) +
    "&code_challenge_method=S256";

  setStatus("Opening DocTools...");
  try {
    const responseUrl = await launchWebAuthFlow({ url, interactive: true });
    const q = new URL(responseUrl).searchParams;
    const code = q.get("code");
    const gotState = q.get("state");
    if (!code) return setStatus("No code: " + (q.get("error") || "unknown"), "err");
    if (gotState !== state) return setStatus("State mismatch.", "err");

    const body = new URLSearchParams({
      grant_type: "authorization_code",
      code, redirect_uri: redirectUri,
      client_id: clientId, code_verifier: verifier,
    });
    const res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    const json = await res.json().catch(() => ({}));
    if (!res.ok) return setStatus("Token exchange failed: " + (json.error || res.status), "err");
    await api.storage.local.set({ tokens: json });
    setStatus("Signed in successfully.", "ok");
  } catch (e) {
    setStatus("Auth cancelled or failed: " + (e?.message || e), "err");
  }
}

async function copyToken() {
  const { tokens } = await api.storage.local.get("tokens");
  if (!tokens?.access_token) return setStatus("No token yet.", "err");
  await navigator.clipboard.writeText(tokens.access_token);
  setStatus("Access token copied.", "ok");
}

async function clearTokens() {
  await api.storage.local.remove(["tokens"]);
  setStatus("Signed out.", "ok");
}

$("signin").addEventListener("click", signIn);
$("copy").addEventListener("click", copyToken);
$("clear").addEventListener("click", clearTokens);
load();
