import { assert, assertEquals } from "https://deno.land/std@0.224.0/assert/mod.ts";
import { ALLOWED_UPLOAD_MIME_TYPES, allowedUploadType, uploadSignatureMatches } from "./upload-types.ts";

const bytes = (...b: number[]) => new Uint8Array(b);
const text = (s: string) => new TextEncoder().encode(s);

Deno.test("only listed document and image types may be uploaded", () => {
  assertEquals(allowedUploadType("Report.PDF"), { extension: "pdf", mime: "application/pdf" });
  assertEquals(allowedUploadType("photo.jpeg")?.mime, "image/jpeg");
  for (const name of ["page.html", "logo.svg", "run.exe", "script.js", "a.php", "noextension", ".pdf", "trailing.", 42, null]) {
    assertEquals(allowedUploadType(name), null, String(name));
  }
});

Deno.test("the last extension decides, so a disguised name is refused", () => {
  assertEquals(allowedUploadType("invoice.pdf.exe"), null);
  assertEquals(allowedUploadType("invoice.exe.pdf")?.mime, "application/pdf");
});

Deno.test("web pages and scripts are not among the stored content types", () => {
  for (const mime of ["text/html", "image/svg+xml", "application/javascript", "application/octet-stream"]) {
    assert(!ALLOWED_UPLOAD_MIME_TYPES.includes(mime), mime);
  }
});

Deno.test("a file must start like the kind its name claims", () => {
  assert(uploadSignatureMatches("a.pdf", text("%PDF-1.7\n")));
  assert(!uploadSignatureMatches("a.pdf", text("<html><script>")));
  assert(uploadSignatureMatches("a.png", bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a)));
  assert(!uploadSignatureMatches("a.png", bytes(0xff, 0xd8, 0xff, 0xe0)));
  assert(uploadSignatureMatches("a.jpg", bytes(0xff, 0xd8, 0xff, 0xe0)));
  assert(uploadSignatureMatches("a.docx", bytes(0x50, 0x4b, 0x03, 0x04, 0x14)));
  assert(!uploadSignatureMatches("a.docx", bytes(0x4d, 0x5a, 0x90, 0x00)));
  assert(uploadSignatureMatches("a.webp", text("RIFF\0\0\0\0WEBPVP8 ")));
  assert(uploadSignatureMatches("a.heic", bytes(0, 0, 0, 0x18, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63)));
  assert(uploadSignatureMatches("a.csv", text("name,total\nA,1\n")));
  assert(!uploadSignatureMatches("a.csv", bytes(0x4d, 0x5a, 0x00, 0x00)));
  assert(!uploadSignatureMatches("a.exe", bytes(0x4d, 0x5a)));
  assert(!uploadSignatureMatches("a.pdf", bytes()));
});
