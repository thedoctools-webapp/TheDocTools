#!/usr/bin/env tsx
// Design-token ratchet (supports R6). Runs ESLint on the app and fails if
// the number of design-token violations grows past the pinned ceiling.
// The ceiling ratchets down as leaks are fixed | never up.
//
// Usage: `bun run tokens:ratchet` (invoked in CI / pre-push).

import { execSync } from "node:child_process";

const CEILING = 76; // last measured 2026-07-09; lower this when you fix leaks.

let output = "";
try {
  output = execSync("bun run lint", { encoding: "utf8", stdio: ["ignore", "pipe", "pipe"] });
} catch (e: unknown) {
  const err = e as { stdout?: string; stderr?: string };
  output = (err.stdout ?? "") + (err.stderr ?? "");
}

const count = (output.match(/Design tokens only/g) ?? []).length;
console.log(`design-token violations: ${count} (ceiling ${CEILING})`);

if (count > CEILING) {
  console.error(
    `\n[design-token-ratchet] regression: ${count} violations exceed ceiling ${CEILING}.\n` +
      `Either remove the new hardcoded color(s) or, if intentional, add an eslint-disable comment.`,
  );
  process.exit(1);
}

if (count < CEILING) {
  console.warn(
    `[design-token-ratchet] great news | ratchet the CEILING in scripts/design-token-ratchet.ts down to ${count}.`,
  );
}
