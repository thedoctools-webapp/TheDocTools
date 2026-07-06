// RFC 7807 problem+json envelope + Zod error mapper.
import type { ZodError, ZodIssue } from "zod";
import { ERROR_CODES, type ErrorCode } from "./codes";

export type ProblemFieldError = {
  path: string;
  code: string;
  message: string;
};

export type Problem = {
  type: string;
  title: string;
  status: number;
  code: ErrorCode;
  detail: string;
  instance?: string;
  request_id?: string;
  errors?: ProblemFieldError[];
};

const TYPE_BASE = "https://errors.doctools.app/";

export class DomainError extends Error {
  code: ErrorCode;
  status: number;
  fieldErrors?: ProblemFieldError[];
  constructor(
    code: ErrorCode,
    status: number,
    message?: string,
    fieldErrors?: ProblemFieldError[],
  ) {
    super(message ?? ERROR_CODES[code]);
    this.code = code;
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

const issueToField = (issue: ZodIssue): ProblemFieldError => ({
  path: issue.path.join("."),
  code: `validation.${issue.code}`,
  message: issue.message,
});

export function zodToProblem(err: ZodError, instance?: string): Problem {
  return {
    type: `${TYPE_BASE}validation.field_invalid`,
    title: "Validation failed",
    status: 422,
    code: "validation.field_invalid",
    detail: ERROR_CODES["validation.field_invalid"],
    instance,
    errors: err.issues.map(issueToField),
  };
}

export function domainToProblem(err: DomainError, instance?: string): Problem {
  return {
    type: `${TYPE_BASE}${err.code}`,
    title: err.message,
    status: err.status,
    code: err.code,
    detail: err.message,
    instance,
    errors: err.fieldErrors,
  };
}
