/*!
 * DocTools "Sign in with DocTools" SDK v1
 * Drop-in OAuth 2.1 + PKCE client for third-party sites.
 *
 * One-line usage:
 *   <script src="https://thedoctools.lovable.app/sdk/signin.js"
 *           data-client-id="YOUR_CLIENT_ID"
 *           data-redirect-uri="https://your.app/callback"
 *           data-scope="openid profile email"
 *           data-selector="#doctools-signin"></script>
 *
 * Programmatic:
 *   DocToolsAuth.init({ clientId, redirectUri, scope })
 *   DocToolsAuth.signIn()
 *   const { code, state } = DocToolsAuth.parseCallback()
 *   const tokens = await DocToolsAuth.exchange(code)
 */
(function (global) {
  "use strict";

  var DEFAULT_ISSUER = "https://thedoctools.lovable.app";
  var AUTHORIZE_PATH = "/oauth/authorize";
  var TOKEN_ENDPOINT =
    "https://lwplvpprnsbsytdljmwu.supabase.co/functions/v1/oauth-token";

  var STORAGE_KEY = "doctools.pkce";

  function b64url(bytes) {
    var s = "";
    for (var i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function randomString(len) {
    var arr = new Uint8Array(len);
    (global.crypto || global.msCrypto).getRandomValues(arr);
    return b64url(arr);
  }

  async function sha256(str) {
    var enc = new TextEncoder().encode(str);
    var buf = await (global.crypto.subtle || global.crypto.webkitSubtle).digest(
      "SHA-256",
      enc,
    );
    return b64url(new Uint8Array(buf));
  }

  var config = {
    issuer: DEFAULT_ISSUER,
    clientId: null,
    redirectUri: null,
    scope: "openid profile email",
  };

  function init(opts) {
    if (!opts || !opts.clientId) throw new Error("[DocToolsAuth] clientId required");
    config.clientId = opts.clientId;
    config.redirectUri =
      opts.redirectUri || global.location.origin + "/callback";
    config.scope = opts.scope || config.scope;
    config.issuer = opts.issuer || config.issuer;
    return config;
  }

  async function signIn() {
    if (!config.clientId) throw new Error("[DocToolsAuth] call init() first");
    var verifier = randomString(48);
    var challenge = await sha256(verifier);
    var state = randomString(24);
    var nonce = randomString(24);
    try {
      sessionStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({ verifier: verifier, state: state, nonce: nonce }),
      );
    } catch (_) {}
    var url =
      config.issuer +
      AUTHORIZE_PATH +
      "?response_type=code" +
      "&client_id=" + encodeURIComponent(config.clientId) +
      "&redirect_uri=" + encodeURIComponent(config.redirectUri) +
      "&scope=" + encodeURIComponent(config.scope) +
      "&state=" + encodeURIComponent(state) +
      "&nonce=" + encodeURIComponent(nonce) +
      "&code_challenge=" + encodeURIComponent(challenge) +
      "&code_challenge_method=S256";
    global.location.assign(url);
  }

  function parseCallback(search) {
    var q = new URLSearchParams(search || global.location.search);
    var code = q.get("code");
    var state = q.get("state");
    var error = q.get("error");
    var stored = null;
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}
    if (error) return { error: error, description: q.get("error_description") };
    if (stored && state && stored.state !== state) {
      return { error: "state_mismatch" };
    }
    return { code: code, state: state, verifier: stored && stored.verifier };
  }

  async function exchange(code, verifier) {
    if (!config.clientId) throw new Error("[DocToolsAuth] call init() first");
    var stored = null;
    try {
      stored = JSON.parse(sessionStorage.getItem(STORAGE_KEY) || "null");
    } catch (_) {}
    var cv = verifier || (stored && stored.verifier);
    if (!cv) throw new Error("[DocToolsAuth] missing PKCE verifier");
    var body = new URLSearchParams({
      grant_type: "authorization_code",
      code: code,
      redirect_uri: config.redirectUri,
      client_id: config.clientId,
      code_verifier: cv,
    });
    var res = await fetch(TOKEN_ENDPOINT, {
      method: "POST",
      headers: { "content-type": "application/x-www-form-urlencoded" },
      body: body.toString(),
    });
    var json = await res.json().catch(function () { return {}; });
    try { sessionStorage.removeItem(STORAGE_KEY); } catch (_) {}
    if (!res.ok) throw Object.assign(new Error("token_exchange_failed"), { status: res.status, body: json });
    return json;
  }

  function renderButton(target, label) {
    var el =
      typeof target === "string" ? document.querySelector(target) : target;
    if (!el) return null;
    var btn = document.createElement("button");
    btn.type = "button";
    btn.className = "doctools-signin-btn";
    btn.setAttribute(
      "style",
      [
        "display:inline-flex", "align-items:center", "gap:8px",
        "padding:10px 16px", "border-radius:10px", "border:1px solid #1f2a44",
        "background:#0B1220", "color:#E6ECFF",
        "font:600 14px/1 -apple-system,Segoe UI,Inter,sans-serif",
        "cursor:pointer", "box-shadow:0 1px 2px rgba(0,0,0,.25)",
      ].join(";"),
    );
    btn.innerHTML =
      '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" aria-hidden="true">' +
      '<path d="M4 6h12a4 4 0 010 8H8a4 4 0 000 8h12" stroke="#5B8CFF" stroke-width="2.2" stroke-linecap="round"/>' +
      "</svg>" +
      "<span>" + (label || "Sign in with DocTools") + "</span>";
    btn.addEventListener("click", function () { signIn(); });
    el.appendChild(btn);
    return btn;
  }

  // Auto-init from <script data-*> attributes
  function autoInit() {
    var scripts = document.querySelectorAll("script[data-client-id]");
    for (var i = 0; i < scripts.length; i++) {
      var s = scripts[i];
      var src = (s.getAttribute("src") || "").toLowerCase();
      if (src.indexOf("signin.js") === -1) continue;
      try {
        init({
          clientId: s.getAttribute("data-client-id"),
          redirectUri: s.getAttribute("data-redirect-uri") || undefined,
          scope: s.getAttribute("data-scope") || undefined,
          issuer: s.getAttribute("data-issuer") || undefined,
        });
        var selector = s.getAttribute("data-selector");
        if (selector) renderButton(selector, s.getAttribute("data-label"));
      } catch (e) {
        console.error(e);
      }
      break;
    }
  }

  var api = {
    version: "1.0.0",
    init: init,
    signIn: signIn,
    parseCallback: parseCallback,
    exchange: exchange,
    renderButton: renderButton,
    get config() { return Object.assign({}, config); },
  };

  global.DocToolsAuth = api;

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", autoInit);
  } else {
    autoInit();
  }
})(typeof window !== "undefined" ? window : this);
