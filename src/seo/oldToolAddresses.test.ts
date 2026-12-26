import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { allTools } from "@/lib/toolCategories";
import { flatToolAddress, oldToolAddresses } from "./oldToolAddresses";
import { listedPages } from "./pageHead";
import { renderForwardingPage } from "./prerender";

const shell = readFileSync("index.html", "utf8");
const ORIGIN = "https://thedoctools.lovable.app";
const old = oldToolAddresses();

describe("old-style tool addresses", () => {
  it("forward to the flat address of a live tool", () => {
    const live = new Set(allTools.map((t) => t.href));
    expect(old).toContainEqual({ from: "/tools/compress-pdf", to: "/compress-pdf", label: "Compress PDF" });
    expect(old.some((o) => o.from === "/tools/pdf/compress-pdf" && o.to === "/compress-pdf")).toBe(true);
    for (const o of old) expect(live.has(o.to)).toBe(true);
  });

  it("never replace a page that exists", () => {
    const pages = new Set([...listedPages().map((p) => p.path), ...allTools.map((t) => t.href)]);
    expect(new Set(old.map((o) => o.from)).size).toBe(old.length);
    for (const o of old) expect(pages.has(o.from)).toBe(false);
  });

  it("name the tool as the page's address and send the reader there", () => {
    const html = renderForwardingPage(shell, `${ORIGIN}/compress-pdf`, "Compress PDF");
    expect(html).toContain(`<link rel="canonical" href="${ORIGIN}/compress-pdf"`);
    expect(html).toContain(`<meta http-equiv="refresh" content="0; url=${ORIGIN}/compress-pdf"`);
    expect(html).toContain("Continue to Compress PDF");
  });

  it("resolve a tool slug and nothing else", () => {
    expect(flatToolAddress("compress-pdf")).toBe("/compress-pdf");
    expect(flatToolAddress("Compress-PDF")).toBe("/compress-pdf");
    expect(flatToolAddress("zzz-nope")).toBeUndefined();
  });
});
