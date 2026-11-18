// @vitest-environment node
import { describe, expect, it } from "vitest";
import { decodeJwt, run } from "./engine";
import { silentLogger } from "../types";

const ctx = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });
const b64url = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");
const token = (payload: object, header: object = { alg: "HS256", typ: "JWT" }) => `${b64url(header)}.${b64url(payload)}.c2ln`;

describe("jwt-decoder engine", () => {
  it("decodes header and payload, including non-ASCII claims", () => {
    const out = JSON.parse(decodeJwt(token({ sub: "42", name: "Zoë 🌍" }), 1_700_000_000));
    expect(out.header).toEqual({ alg: "HS256", typ: "JWT" });
    expect(out.payload).toEqual({ sub: "42", name: "Zoë 🌍" });
    expect(out.signature).toBe("present, not verified");
    expect(out.timing.status).toBe("No expiry claim");
  });

  it("reports an expired token when exp is in the past", () => {
    const out = JSON.parse(decodeJwt(token({ exp: 1_000 }), 2_000));
    expect(out.timing).toEqual({ status: "Expired", expiresAt: "1970-01-01T00:16:40.000Z" });
  });

  it("reports a token that is not valid yet when nbf is in the future", () => {
    expect(JSON.parse(decodeJwt(token({ nbf: 3_000, exp: 4_000 }), 2_000)).timing.status).toBe("Not yet valid");
  });

  it("accepts a Bearer prefix", () => {
    expect(JSON.parse(decodeJwt(`Bearer ${token({ exp: 5_000 })}`, 2_000)).timing.status).toBe("Not expired");
  });

  it("rejects tokens without three parts and encrypted tokens", async () => {
    expect(await run("abc.def", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input" } });
    expect(await run("a.b.c.d.e", {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input", message: expect.stringContaining("encrypted") } });
  });

  it("rejects a payload that is not a JSON object", async () => {
    const bad = `${b64url({ alg: "none" })}.${Buffer.from("[1,2]").toString("base64url")}.`;
    expect(await run(bad, {}, ctx())).toMatchObject({ ok: false, error: { code: "invalid_input", message: "The payload must be a JSON object." } });
  });

  it("returns cancellation when aborted", async () => {
    const c = new AbortController(); c.abort();
    expect(await run(token({}), {}, ctx(c.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});
