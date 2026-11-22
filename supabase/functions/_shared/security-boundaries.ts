export function outOfScopeIds(candidateIds: readonly string[], allowedIds: readonly string[]): string[] {
  const allowed = new Set(allowedIds);
  return [...new Set(candidateIds)].filter((id) => !allowed.has(id));
}

export function isOwnedByUser(ownerId: unknown, userId: string): boolean {
  return typeof ownerId === "string" && ownerId === userId;
}

export function isExecutionArtifactKeyOwnedByUser(
  key: unknown,
  userId: string,
  executionId: string,
): boolean {
  if (typeof key !== "string" || !userId || !executionId) return false;
  const parts = key.split("/");
  return parts.length >= 3 &&
    parts[0] === userId &&
    parts[1] === executionId &&
    parts.every((part) => part.length > 0 && part !== "." && part !== ".." && !part.includes("\\"));
}

export function isSameTrackingUser(
  existingUserId: string | null,
  actorUserId: string | null,
): boolean {
  return existingUserId === actorUserId;
}

export function canInitializeProvisionedProfile(isNewlyCreated: boolean): boolean {
  return isNewlyCreated;
}

export function canDecideApprovalIndependently(
  requestedBy: string | null,
  deciderId: string,
): boolean {
  return requestedBy !== deciderId;
}