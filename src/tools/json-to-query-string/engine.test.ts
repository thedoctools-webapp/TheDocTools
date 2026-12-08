// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-to-query-string engine", () => {
  it("percent-encodes values and uses bracket keys for nested data", async () => {
    expect(await run('{"q":"café & tea","user":{"name":"Ana"},"tags":["a","b"],"empty":null,"ok":true}', {}, context())).toMatchObject({
      ok: true,
      data: "?q=caf%C3%A9+%26+tea&user%5Bname%5D=Ana&tags%5B0%5D=a&tags%5B1%5D=b&empty=&ok=true",
    });
  });

  it("returns an empty string for an empty object and rejects arrays", async () => {
    expect(await run("{}", {}, context())).toMatchObject({ ok: true, data: "" });
    expect(await run("[1]", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
