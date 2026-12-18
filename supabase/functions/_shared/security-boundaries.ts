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
/**
 * Two-factor level carried by an access token. Call only after the token's
 * signature has been verified (getUser / getClaims); this reads, it does not verify.
 */
export function tokenAssuranceLevel(authorization: string | null | undefined): "aal1" | "aal2" | null {
  const token = (authorization ?? "").replace(/^Bearer\s+/i, "");
  const part = token.split(".")[1];
  if (!part) return null;
  try {
    const padded = part.replace(/-/g, "+").replace(/_/g, "/").padEnd(Math.ceil(part.length / 4) * 4, "=");
    const aal = (JSON.parse(atob(padded)) as { aal?: unknown }).aal;
    return aal === "aal2" ? "aal2" : aal === "aal1" ? "aal1" : null;
  } catch {
    return null;
  }
}

/** Admin-only powers inside a handler need the admin role and a two-factor session. */
export function hasVerifiedAdminSession(isPlatformAdmin: boolean, authorization: string | null | undefined): boolean {
  return isPlatformAdmin && tokenAssuranceLevel(authorization) === "aal2";
}

/** A conversation sent to a model must end with the caller's own turn. */
export function endsWithUserMessage(messages: unknown): boolean {
  if (!Array.isArray(messages) || messages.length === 0) return false;
  const last = messages[messages.length - 1] as { role?: unknown } | null;
  return typeof last === "object" && last !== null && last.role === "user";
}

/** An organisation or tenant label is kept only when the verified caller belongs to it. */
export function trustedScopeId(claimed: unknown, allowed: ReadonlySet<string>): string | null {
  return typeof claimed === "string" && allowed.has(claimed.toLowerCase()) ? claimed.toLowerCase() : null;
}

/** A user label on telemetry is kept only when it is the verified caller. */
export function trustedUserId(claimed: unknown, verifiedUserId: string | null): string | null {
  return typeof claimed === "string" && verifiedUserId !== null &&
      claimed.toLowerCase() === verifiedUserId.toLowerCase()
    ? verifiedUserId
    : null;
}

/**
 * A visit session may only be continued by whoever started it: the same
 * signed-in user, or for a signed-out session the same visitor id.
 */
export function canUseTrackingSession(
  session: { user_id: string | null; anonymous_id: string | null },
  actor: { userId: string | null; anonymousId: string | null },
): boolean {
  if (session.user_id !== null) return session.user_id === actor.userId;
  if (actor.userId !== null) return false;
  return session.anonymous_id !== null && session.anonymous_id === actor.anonymousId;
}

/** The person who started a workflow run cannot approve its own step (they may reject it). */
export function canDecideOwnRunApproval(
  runOwnerId: string | null,
  deciderId: string,
  decision: "approve" | "reject",
): boolean {
  return decision === "reject" || runOwnerId !== deciderId;
}

/** Compares what was really stored with what the upload was declared to be. */
export function uploadedObjectProblem(
  declaredBytes: number,
  actualBytes: number | null,
  maxBytes: number,
): "size_unknown" | "larger_than_declared" | "too_large" | null {
  if (actualBytes === null || !Number.isFinite(actualBytes) || actualBytes < 0) return "size_unknown";
  if (actualBytes > maxBytes) return "too_large";
  if (actualBytes > declaredBytes) return "larger_than_declared";
  return null;
}

/**
 * Who may change an organisation membership. Only an owner (or a platform admin)
 * may hand out the owner role or touch an owner's membership; an organisation
 * admin manages everyone else. `newRole` is null for a removal.
 */
export function orgMembershipChangeProblem(change: {
  actorRole: string | null;
  isPlatformAdmin: boolean;
  targetRole: string | null;
  newRole: string | null;
}): "not_allowed" | "owner_only" | null {
  if (change.isPlatformAdmin || change.actorRole === "owner") return null;
  if (change.actorRole !== "admin") return "not_allowed";
  if (change.newRole === "owner" || change.targetRole === "owner") return "owner_only";
  return null;
}

/** An invitation emails a stranger in the app's name: one unanswered invitation per address, and a ceiling per workspace. */
export function pendingInviteProblem(
  pendingEmails: readonly unknown[],
  email: string,
  maxPending: number,
): "already_invited" | "too_many_pending" | null {
  const wanted = email.trim().toLowerCase();
  if (pendingEmails.some((e) => typeof e === "string" && e.trim().toLowerCase() === wanted)) return "already_invited";
  if (pendingEmails.length >= maxPending) return "too_many_pending";
  return null;
}

/** Keys that change an object's behaviour when copied from request data; copied records skip them. */
export function isUnsafeObjectKey(key: string): boolean {
  return key === "__proto__" || key === "constructor" || key === "prototype";
}

const UUID_SHAPE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
/** An identifier from a request is used in a database filter only when it is a plain UUID. */
export function isUuid(value: unknown): value is string {
  return typeof value === "string" && UUID_SHAPE.test(value);
}
