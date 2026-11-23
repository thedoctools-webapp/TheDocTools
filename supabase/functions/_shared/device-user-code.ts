const DEVICE_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const DEVICE_CODE_LENGTH = 16;

export function createDeviceUserCode(): string {
  const bytes = new Uint8Array(DEVICE_CODE_LENGTH);
  crypto.getRandomValues(bytes);
  const characters = Array.from(bytes, (byte) => DEVICE_CODE_ALPHABET[byte & 31]);
  return characters.join("").match(/.{1,4}/g)?.join("-") ?? "";
}

export function normalizeDeviceUserCode(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const compact = value.trim().toUpperCase().replace(/[\s-]/g, "");
  if (!/^[A-HJ-NP-Z2-9]{8}(?:[A-HJ-NP-Z2-9]{8})?$/.test(compact)) return null;
  return compact.match(/.{1,4}/g)?.join("-") ?? null;
}