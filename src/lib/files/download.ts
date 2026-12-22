const FUNCTION_BASE = `${import.meta.env.VITE_SUPABASE_URL}/functions/v1`;
const API_KEY = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY as string;

/** Fetches an authorized file and returns a browser-local URL, never a reusable storage link. */
export async function fetchDownloadObjectUrl(
  functionName: "file-download" | "file-share-download" | "compliance-bundle" | `trust-api/export/${string}`,
  body: Record<string, unknown> | undefined,
  accessToken?: string,
  method: "POST" | "GET" = "POST",
): Promise<string> {
  const response = await fetch(`${FUNCTION_BASE}/${functionName}`, {
    method,
    headers: {
      apikey: API_KEY,
      "Content-Type": "application/json",
      ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    },
    body: method === "POST" ? JSON.stringify(body ?? {}) : undefined,
  });

  if (!response.ok) {
    const payload = await response.json().catch(() => null) as { error?: string } | null;
    throw new Error(payload?.error || `download_failed_${response.status}`);
  }

  const url = URL.createObjectURL(await response.blob());
  globalThis.setTimeout(() => URL.revokeObjectURL(url), 5 * 60 * 1000);
  return url;
}

export function saveBrowserDownload(url: string, filename: string): void {
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  anchor.style.display = "none";
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
}
