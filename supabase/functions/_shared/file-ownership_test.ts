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