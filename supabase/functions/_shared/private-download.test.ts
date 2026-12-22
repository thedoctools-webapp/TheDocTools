import { assertEquals, assertRejects } from "jsr:@std/assert";
import { contentDisposition, privateDownloadResponse } from "./private-download.ts";

Deno.test("private download streams bytes without exposing the storage address", async () => {
  let requested = "";
  const response = await privateDownloadResponse({
    signedUrl: "https://storage.invalid/private-token",
    filename: "quarterly report.pdf",
    mimeType: "application/pdf",
    corsHeaders: { "Access-Control-Allow-Origin": "*" },
    fetchImpl: (input) => {
      requested = String(input);
      return Promise.resolve(new Response("pdf bytes", {
        status: 200,
        headers: { "Content-Length": "9" },
      }));
    },
  });

  assertEquals(requested, "https://storage.invalid/private-token");
  assertEquals(await response.text(), "pdf bytes");
  assertEquals(response.headers.get("Content-Type"), "application/pdf");
  assertEquals(response.headers.get("Content-Length"), "9");
  assertEquals(response.headers.get("Cache-Control"), "private, no-store, max-age=0");
  assertEquals(response.headers.get("Content-Disposition"), contentDisposition("quarterly report.pdf"));
});

Deno.test("download names cannot inject response headers", () => {
  const value = contentDisposition('bad"\r\nSet-Cookie: stolen.txt');
  assertEquals(value.includes("\r"), false);
  assertEquals(value.includes("\n"), false);
  assertEquals(value.includes("Set-Cookie"), false);
});

Deno.test("private download refuses a failed storage read", async () => {
  await assertRejects(
    () => privateDownloadResponse({
      signedUrl: "https://storage.invalid/missing",
      filename: "missing.txt",
      mimeType: null,
      corsHeaders: {},
      fetchImpl: () => Promise.resolve(new Response("missing", { status: 404 })),
    }),
    Error,
    "storage_download_failed",
  );
});
