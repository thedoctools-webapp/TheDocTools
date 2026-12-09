// @vitest-environment happy-dom
import { describe, expect, it } from "vitest";
import { htmlToPlainText } from "./safeHtml";

// The cleaner itself needs a real browser; scripts/audit-document-html-safety.py checks it through Word to HTML.

describe("document HTML safety", () => {
  it("reads text without script or style content", () => {
    expect(htmlToPlainText("<h1>Title</h1><style>p{color:red}</style><script>var a = 1;</script><p>AT&amp;T &lt;b&gt;</p>")).toBe("TitleAT&T <b>");
  });
});
