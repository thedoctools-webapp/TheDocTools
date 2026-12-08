import type { EngineContext, EngineResult } from "../types";
import { runTextTransform } from "../shared/textTransform";
import { iso, readJwt } from "../jwt-decoder/engine";

function span(seconds: number): string {
  const total = Math.floor(Math.abs(seconds));
  const days = Math.floor(total / 86400), hours = Math.floor((total % 86400) / 3600), minutes = Math.floor((total % 3600) / 60);
  const parts = [days && `${days} d`, hours && `${hours} h`, minutes && `${minutes} min`].filter(Boolean);
  return parts.length ? parts.join(" ") : `${total} s`;
}

/** Reports a JWT's time claims against `nowSeconds`. The signature is never verified, so the report says so. */
export function checkJwtExpiry(token: string, nowSeconds: number): string {
  const { payload, parts } = readJwt(token);
  const { exp, nbf, iat } = payload;
  const lines: string[] = [];
  if (typeof nbf === "number" && nbf > nowSeconds) lines.push(`Status: Not yet valid (starts in ${span(nbf - nowSeconds)})`);
  else if (typeof exp === "number") lines.push(exp <= nowSeconds ? `Status: Expired (${span(nowSeconds - exp)} ago)` : `Status: Not expired (${span(exp - nowSeconds)} left)`);
  else if (exp !== undefined) lines.push("Status: Unknown (the exp claim is not a number)");
  else lines.push("Status: No expiry claim (the token does not say when it ends)");
  lines.push(`Expires: ${iso(exp) ?? "not stated"}`, `Issued: ${iso(iat) ?? "not stated"}`, `Not before: ${iso(nbf) ?? "not stated"}`, `Checked at: ${iso(nowSeconds)}`);
  lines.push("", parts[2] ? "Signature: present, not verified. This only reads the dates written in the token; it does not prove the token is genuine." : "Signature: missing. This token is unsecured and anyone could have written it.");
  return lines.join("\n");
}

export function run(input: string, _options: Record<string, never>, ctx: EngineContext): Promise<EngineResult<string>> {
  return runTextTransform(input, (text) => checkJwtExpiry(text, Math.floor(Date.now() / 1000)), ctx, { working: "Reading token dates", done: "Token dates read", failed: "JWT expiry check" });
}
