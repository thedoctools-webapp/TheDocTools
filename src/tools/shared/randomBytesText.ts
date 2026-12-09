export type RandomBytes = (count: number) => Uint8Array;

/** Secure random bytes; Web Crypto fills at most 65536 bytes per call, far above any tool limit here. */
export const secureBytes: RandomBytes = (count) => globalThis.crypto.getRandomValues(new Uint8Array(count));

export const bytesToHex = (bytes: Uint8Array): string => Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");

export function bytesToBase64(bytes: Uint8Array): string {
  let binary = "";
  for (const b of bytes) binary += String.fromCharCode(b);
  return btoa(binary);
}

/** URL-safe Base64 without padding (RFC 4648 section 5). */
export const bytesToBase64Url = (bytes: Uint8Array): string => bytesToBase64(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
