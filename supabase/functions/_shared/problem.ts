// RFC 7807 problem+json helper for edge functions (B-3 in Phase 6 audit).
// Companion to the client-side helper in src/exceptions/responses/problem.ts.
export type ProblemCode =
  | "bad_request"
  | "unauthorized"
  | "forbidden"
  | "not_found"
  | "conflict"
  | "rate_limited"
  | "unprocessable"
  | "internal";

const STATUS: Record<ProblemCode, number> = {
  bad_request: 400,
  unauthorized: 401,
  forbidden: 403,
  not_found: 404,
  conflict: 409,
  rate_limited: 429,
  unprocessable: 422,
  internal: 500,
};

const TYPE_BASE = "https://thedoctools.lovable.app/problems";

export interface ProblemInit {
  code: ProblemCode;
  title?: string;
  detail?: string;
  instance?: string;
  extensions?: Record<string, unknown>;
}

export function problemResponse(
  init: ProblemInit,
  extraHeaders: Record<string, string> = {},
): Response {
  const status = STATUS[init.code];
  const body = {
    type: `${TYPE_BASE}/${init.code}`,
    title: init.title ?? init.code.replace(/_/g, " "),
    status,
    detail: init.detail,
    instance: init.instance,
    ...(init.extensions ?? {}),
  };
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      ...extraHeaders,
      "Content-Type": "application/problem+json",
    },
  });
}
