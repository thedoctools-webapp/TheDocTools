import { isSafeOwnedStorageObject } from "./file-ownership.ts";

Deno.test("file deletion accepts only the owner's supported bucket path", () => {
  if (!isSafeOwnedStorageObject({
    owner_id: "user-123",
    bucket: "user-files",
    storage_path: "user-123/file-456/report.pdf",
  }, "user-123")) {
    throw new Error("the owner's file path should be accepted");
  }
  if (isSafeOwnedStorageObject({
    owner_id: "user-123",
    bucket: "user-files",
    storage_path: "user-999/file-456/report.pdf",
  }, "user-123")) {
    throw new Error("another user's storage path must be rejected");
  }
  if (isSafeOwnedStorageObject({
    owner_id: "user-123",
    bucket: "private-admin-bucket",
    storage_path: "user-123/file-456/report.pdf",
  }, "user-123")) {
    throw new Error("unsupported buckets must be rejected");
  }
  if (isSafeOwnedStorageObject({
    owner_id: "user-123",
    bucket: "user-files",
    storage_path: "user-123/../user-999/report.pdf",
  }, "user-123")) {
    throw new Error("path traversal must be rejected");
  }
});
import { isGrantCurrent } from "./file-ownership.ts";

Deno.test("an expired file grant no longer opens the file", () => {
  const now = Date.parse("2026-12-15T10:00:00Z");
  if (!isGrantCurrent(null, now)) throw new Error("a grant without an end date should count");
  if (!isGrantCurrent("2026-12-15T10:00:01Z", now)) throw new Error("a grant ending later should count");
  if (isGrantCurrent("2026-12-15T09:59:59Z", now)) throw new Error("a grant that ended should not count");
  if (isGrantCurrent("2026-12-15T10:00:00Z", now)) throw new Error("a grant ending now should not count");
  if (isGrantCurrent("not a date", now)) throw new Error("an unreadable end date should not count");
});
