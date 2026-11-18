// @vitest-environment node
import { describe, expect, it } from "vitest";
import { run } from "./engine";
import { silentLogger } from "../types";

const ctx = () => ({ signal: new AbortController().signal, logger: silentLogger, onProgress: () => undefined });

describe("query-string-builder engine", () => {
  it("encodes values and repeats keys for lists", async () => {
    expect(await run('{"page": 2, "tags": ["a", "b"], "q": "hello world & more", "city": "München", "on": true, "empty": null}', {}, ctx()))
      .toMatchObject({ ok: true, data: "?page=2&tags=a&tags=b&q=hello+world+%26+more&city=M%C3%BCnchen&on=true&empty=" });
  });

  it("returns an empty result for an empty object", async () => {
    expect(await run("{}", {}, ctx())).toMatchObject({ ok: true, data: "" });
  });

  it("rejects invalid JSON, non-objects and nested values", async () => {
    expect(await run("{page: 2}", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("[1,2]", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run('{"filter": {"a": 1}}', {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input", message: expect.stringContaining('"filter"') } });
  });
});
