// Frozen registry of stable, machine-readable error codes used across
// transport, service, and integration layers. Add | never rename.
export const ERROR_CODES = {
  // Transport
  "request.malformed": "Request body could not be parsed.",
  "request.too_large": "Request payload exceeds the maximum allowed size.",
  "request.unsupported_media_type": "Content-Type is not supported.",
  "request.missing_idempotency_key": "Idempotency-Key header is required.",
  // Validation
  "validation.field_invalid": "One or more fields are invalid.",
  "validation.enum_mismatch": "Value is not in the allowed set.",
  "validation.string.too_short": "String is shorter than required.",
  "validation.string.too_long": "String is longer than allowed.",
  "validation.number.out_of_range": "Number is out of the allowed range.",
  // Auth
  "auth.unauthenticated": "Authentication is required.",
  "auth.forbidden": "You do not have permission to perform this action.",
  "auth.session_expired": "Your session has expired.",
  // Domain
  "domain.not_found": "The requested resource was not found.",
  "domain.conflict": "The request conflicts with the current state.",
  "domain.invalid_state": "Operation is not allowed in the current state.",
  "domain.quota_exceeded": "Plan quota exceeded.",
  "domain.ownership_required": "You do not own this resource.",
  // Infrastructure
  "rate.limited": "Too many requests. Please retry later.",
  "internal.unknown": "An internal error occurred.",
} as const;

export type ErrorCode = keyof typeof ERROR_CODES;

export const isErrorCode = (v: unknown): v is ErrorCode =>
  typeof v === "string" && v in ERROR_CODES;
