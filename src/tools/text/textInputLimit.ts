/** Text limits are measured in UTF-8 bytes, matching the engine input. */
export function isWithinTextLimit(value: string, maxBytes: number): boolean {
  return new TextEncoder().encode(value).byteLength <= maxBytes;
}