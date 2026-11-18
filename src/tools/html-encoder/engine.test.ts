// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("html-encoder engine", () => {
  it("escapes the five HTML-special characters and keeps line breaks", async () => {
    expect(await run(`<a href="x">Tom & 'Jo'</a>\nCafé`, { scope: "essential" }, context())).toMatchObject({
      ok: true,
      data: "&lt;a href=&quot;x&quot;&gt;Tom &amp; &#39;Jo&#39;&lt;/a&gt;\nCafé",
    });
  });

  it("encodes non-ASCII code points as numeric entities when asked", async () => {
    expect(await run("Café 🎉", { scope: "non-ascii" }, context())).toMatchObject({ ok: true, data: "Caf&#233; &#127881;" });
  });
});
