// @vitest-environment node
import { describe, expect, it } from "vitest";
import { convertTextToList, run } from "./engine";
import { silentLogger } from "../types";

const context = (signal = new AbortController().signal) => ({ signal, logger: silentLogger, onProgress: () => undefined });

describe("text-to-list engine", () => {
  it("converts lines to a numbered list", () => {
    expect(convertTextToList("alpha\nbeta", "numbered")).toBe("1. alpha\n2. beta");
  });

  it("converts lines to bullets and HTML list items", () => {
    expect(convertTextToList("alpha\nbeta", "bulleted")).toBe("- alpha\n- beta");
    expect(convertTextToList("alpha\nbeta", "html")).toBe("<ul>\n  <li>alpha</li>\n  <li>beta</li>\n</ul>");
  });

  it("escapes HTML-sensitive text in generated list items", () => {
    expect(convertTextToList("<script>alert('x')</script> & more", "html")).toBe("<ul>\n  <li>&lt;script&gt;alert(&#39;x&#39;)&lt;/script&gt; &amp; more</li>\n</ul>");
  });

  it("reports cancellation", async () => {
    const controller = new AbortController();
    controller.abort();
    expect(await run("alpha", { style: "numbered" }, context(controller.signal))).toMatchObject({ ok: false, error: { code: "cancelled" } });
  });
});