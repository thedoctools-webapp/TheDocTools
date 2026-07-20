/* Sign in with DocTools - popup logic (MV3, uses chrome.identity) */
const ISSUER = "https://thedoctools.lovable.app";
const AUTHORIZE_PATH = "/oauth/authorize";
const TOKEN_ENDPOINT =
  "https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/oauth-token";

const $ = (id) => document.getElementById(id);
const status = (msg, cls = "") => {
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

async function load() {
  const { clientId, scope, tokens } = await chrome.storage.local.get([
    "clientId", "scope", "tokens",
  ]);
  if (clientId) $("clientId").value = clientId;
  if (scope) $("scope").value = scope;
  if (tokens?.access_token) {
    status("Signed in. Token stored locally.", "ok");
  }
}

async function signIn() {
  const clientId = $("clientId").value.trim();
  const scope = $("scope").value.trim() || "openid profile email";
  if (!clientId) return status("Enter a Client ID.", "err");

  const redirectUri = chrome.identity.getRedirectURL("cb");
  const verifier = randomString(48);
  const challenge = await sha256(verifier);
  const state = randomString(24);
  const nonce = randomString(24);

  await chrome.storage.local.set({ clientId, scope, pkce: { verifier, state } });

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

  status("Opening DocTools...");
  try {
    const responseUrl = await chrome.identity.launchWebAuthFlow({
      url, interactive: true,
    });
    const q = new URL(responseUrl).searchParams;
    const code = q.get("code");
    const gotState = q.get("state");
    if (!code) return status("No code returned: " + (q.get("error") || "unknown"), "err");
    if (gotState !== state) return status("State mismatch.", "err");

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
    if (!res.ok) return status("Token exchange failed: " + (json.error || res.status), "err");
    await chrome.storage.local.set({ tokens: json });
    status("Signed in successfully.", "ok");
  } catch (e) {
    status("Auth cancelled or failed: " + (e?.message || e), "err");
  }
}

async function copyToken() {
  const { tokens } = await chrome.storage.local.get("tokens");
  if (!tokens?.access_token) return status("No token yet.", "err");
  await navigator.clipboard.writeText(tokens.access_token);
  status("Access token copied.", "ok");
}

async function clearTokens() {
  await chrome.storage.local.remove(["tokens", "pkce"]);
  status("Signed out.", "ok");
}

$("signin").addEventListener("click", signIn);
$("copy").addEventListener("click", copyToken);
$("clear").addEventListener("click", clearTokens);
load();
