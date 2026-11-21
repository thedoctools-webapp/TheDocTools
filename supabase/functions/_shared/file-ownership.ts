const ALLOWED_FILE_BUCKETS = new Set(["user-files", "tool-outputs", "temp-uploads"]);

export function isSafeOwnedStorageObject(
  asset: { owner_id?: unknown; bucket?: unknown; storage_path?: unknown },
  userId: string,
): boolean {
  if (!userId || asset.owner_id !== userId) return false;
  if (typeof asset.bucket !== "string" || !ALLOWED_FILE_BUCKETS.has(asset.bucket)) return false;
  if (typeof asset.storage_path !== "string") return false;

  const parts = asset.storage_path.split("/");
  return asset.storage_path.startsWith(`${userId}/`) &&
    parts.length >= 3 &&
    parts.every((part) => part.length > 0 && part !== "." && part !== "..");
}