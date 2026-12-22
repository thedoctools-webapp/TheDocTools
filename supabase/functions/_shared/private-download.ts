// Streams a private storage object through an authorized handler. The signed
// storage address stays on the server and is never returned to the browser.
export function contentDisposition(filename: string): string {
  const clean = filename
    .split(/[\r\n\0]/, 1)[0]
    .replace(/[\\"]/g, "_")
    .slice(0, 180) || "download";
  const ascii = clean.replace(/[^\x20-\x7e]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(clean)}`;
}

export async function privateDownloadResponse(options: {
  signedUrl: string;
  filename: string;
  mimeType: string | null;
  corsHeaders: Record<string, string>;
  fetchImpl?: typeof fetch;
}): Promise<Response> {
  const fetcher = options.fetchImpl ?? fetch;
  const upstream = await fetcher(options.signedUrl);
  if (!upstream.ok) {
    await upstream.body?.cancel();
    throw new Error("storage_download_failed");
  }

  const headers: Record<string, string> = {
    ...options.corsHeaders,
    "Content-Type": options.mimeType || upstream.headers.get("Content-Type") || "application/octet-stream",
    "Content-Disposition": contentDisposition(options.filename),
    "Cache-Control": "private, no-store, max-age=0",
    "X-Content-Type-Options": "nosniff",
    "Access-Control-Expose-Headers": "Content-Disposition, Content-Length",
  };
  const length = upstream.headers.get("Content-Length");
  if (length) headers["Content-Length"] = length;

  return new Response(upstream.body, { status: 200, headers });
}
