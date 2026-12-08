// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("json-key-extractor engine", () => {
  it("lists parents before nested keys and does not descend into arrays", async () => {
    expect(await run('{"name":"Ana","address":{"city":"Lyon","geo":{"lat":1}},"tags":[{"x":1}]}', {}, context())).toMatchObject({
      ok: true,
      data: "name\naddress\naddress.city\naddress.geo\naddress.geo.lat\ntags",
    });
  });

  it("asks for corrected input on invalid JSON", async () => {
    expect(await run("not json", {}, context())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
  });
});
