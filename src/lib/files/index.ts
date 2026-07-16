// Public entrypoint for the File Platform SDK.
export * from "./types";
export {
  uploadFile,
  getDownloadUrl,
  deleteFile,
  listFiles,
  getQuota,
  listFolders,
  createFolder,
  renameFolder,
  deleteFolder,
  createShare,
  listShares,
  revokeShare,
  shareUrl,
  listVersions,
  restoreVersion,
  uploadNewVersion,
  moveFile,
  moveFolder,
  getFolderPath,
  rescanFile,
  listQuarantined,
} from "./client";
export { sha256Hex } from "./checksum";
export { getPreviewDataUrl, previewKind, clearPreviewCache } from "./preview";
export { searchFiles, getAssetTags, setAssetTags, type FileSearchParams } from "./search";
export {
  listLifecycleRules,
  upsertLifecycleRule,
  setLifecycleRuleActive,
  deleteLifecycleRule,
  runLifecycleTick,
  type FileLifecycleRule,
  type LifecycleRuleInput,
  type LifecycleAction,
  type LifecycleScope,
} from "./lifecycle";
export {
  bulkDelete,
  bulkMove,
  bulkTag,
  bulkRestore,
  bulkPurge,
  listTrash,
  restoreFile,
  purgeFile,
} from "./bulk";
export { FILE_PLATFORM_SLOS, evaluateSlo, type FilePlatformSlo } from "./slo";
export { trackFileOp, withTiming, type FileOp, type FileEventPayload } from "./telemetry";
