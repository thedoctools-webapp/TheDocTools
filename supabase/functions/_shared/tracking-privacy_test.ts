import { safeTrackingPath, safeTrackingProperties } from "./tracking-privacy.ts";
Deno.test("product event storage excludes private content and uses fixed error categories", () => {
  const p = safeTrackingProperties("tool.run_failed", { filename: "private.pdf", content: "private document", input: "private", error_code: "Failed reading private.pdf", tool_slug: "merge-pdf" }, "/merge-pdf?token=private");
  if (JSON.stringify(p) !== JSON.stringify({ path: "/merge-pdf", error_code: "unknown", tool_slug: "merge-pdf" })) throw new Error("Private tool data was retained");
});
Deno.test("search text and private route tokens are never stored", () => {
  const p = safeTrackingProperties("search.performed", { query: "private search", referrer: "https://example.test/?token=private" }, "/tools");
  if (p.query !== "[not collected]" || p.referrer !== "other" || JSON.stringify(p).includes("private")) throw new Error("Private query data was retained");
  if (safeTrackingPath("/share/private-token") !== "/share") throw new Error("Private route token was retained");
});