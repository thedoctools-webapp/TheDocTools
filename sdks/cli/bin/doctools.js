#!/usr/bin/env node
// DocTools CLI | doctools login  (OAuth 2.1 Device Authorization Grant, RFC 8628)
// Zero dependencies — works in CI, SSH sessions, terminals with no browser.
import { mkdirSync, readFileSync, writeFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";

const ISSUER = process.env.DOCTOOLS_ISSUER ?? "https://thedoctools.lovable.app";
const CLIENT_ID = process.env.DOCTOOLS_CLIENT_ID ?? "dtc_cli_public";
const CONFIG_DIR = join(homedir(), ".doctools");
const TOKEN_FILE = join(CONFIG_DIR, "credentials.json");

async function post(path, body) {
  const res = await fetch(`${ISSUER}${path}`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams(body).toString(),
  });
  const text = await res.text();
  let json = {};
  try { json = JSON.parse(text); } catch { /* keep raw */ }
  return { status: res.status, json, text };
}

function saveTokens(tokens) {
  mkdirSync(CONFIG_DIR, { recursive: true, mode: 0o700 });
  writeFileSync(TOKEN_FILE, JSON.stringify({ ...tokens, saved_at: Date.now() }, null, 2), { mode: 0o600 });
}

function loadTokens() {
  if (!existsSync(TOKEN_FILE)) return null;
  return JSON.parse(readFileSync(TOKEN_FILE, "utf8"));
}

async function login() {
  const scope = process.env.DOCTOOLS_SCOPE ?? "openid profile email offline_access";
  const start = await post("/oauth-device-authorize", { client_id: CLIENT_ID, scope });
  if (start.status !== 200) {
    console.error(`Device authorize failed (${start.status}): ${start.text}`);
    process.exit(1);
  }
  const { device_code, user_code, verification_uri, verification_uri_complete, expires_in, interval } = start.json;
  console.log(`\n  Open this URL in a browser:  ${verification_uri_complete ?? verification_uri}`);
  console.log(`  Enter this code:             ${user_code}\n`);
  console.log(`  (Waiting up to ${expires_in}s...)`);

  const deadline = Date.now() + expires_in * 1000;
  let pollInterval = (interval ?? 5) * 1000;

  while (Date.now() < deadline) {
    await new Promise((r) => setTimeout(r, pollInterval));
    const poll = await post("/oauth-token", {
      grant_type: "urn:ietf:params:oauth:grant-type:device_code",
      device_code,
      client_id: CLIENT_ID,
    });
    if (poll.status === 200) {
      saveTokens(poll.json);
      console.log("\n  Signed in. Credentials saved to ~/.doctools/credentials.json");
      return;
    }
    const err = poll.json?.error;
    if (err === "authorization_pending") continue;
    if (err === "slow_down") { pollInterval += 5000; continue; }
    if (err === "expired_token" || err === "access_denied") {
      console.error(`\n  Sign-in failed: ${err}`);
      process.exit(1);
    }
    console.error(`\n  Unexpected error: ${poll.text}`);
    process.exit(1);
  }
  console.error("\n  Timed out waiting for authorization.");
  process.exit(1);
}

async function whoami() {
  const t = loadTokens();
  if (!t) { console.error("Not signed in. Run: doctools login"); process.exit(1); }
  const res = await fetch(`${ISSUER}/oauth-userinfo`, {
    headers: { Authorization: `Bearer ${t.access_token}` },
  });
  if (res.status === 401) {
    console.error("Access token expired. Run: doctools login");
    process.exit(1);
  }
  console.log(JSON.stringify(await res.json(), null, 2));
}

async function logout() {
  const t = loadTokens();
  if (t?.access_token) {
    await post("/oauth-revoke", { token: t.access_token, client_id: CLIENT_ID });
  }
  if (existsSync(TOKEN_FILE)) writeFileSync(TOKEN_FILE, "");
  console.log("Signed out.");
}

const cmd = process.argv[2];
if (cmd === "login") await login();
else if (cmd === "whoami") await whoami();
else if (cmd === "logout") await logout();
else {
  console.log(`doctools CLI

Usage:
  doctools login     Sign in via device-code flow (for CI / SSH / no-browser)
  doctools whoami    Print the current user
  doctools logout    Revoke and clear credentials

Env:
  DOCTOOLS_ISSUER=${ISSUER}
  DOCTOOLS_CLIENT_ID=${CLIENT_ID}`);
}
