// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("html-decoder engine", () => {
  it("decodes named, decimal and hex entities", async () => {
    expect(await run("&lt;b&gt;Tom &amp; Jo&lt;/b&gt; &copy; &#233; &#x1F389;", {}, context())).toMatchObject({ ok: true, data: "<b>Tom & Jo</b> © é 🎉" });
  });

  it("keeps markup as text and leaves unknown entities untouched", async () => {
    expect(await run(`<img src=x onerror="alert(1)"> &bogus; &amp`, {}, context())).toMatchObject({ ok: true, data: `<img src=x onerror="alert(1)"> &bogus; &amp` });
  });

  it("replaces out-of-range code points with the replacement character", async () => {
    expect(await run("&#x110000; &#0;", {}, context())).toMatchObject({ ok: true, data: "\ufffd \ufffd" });
  });
});
