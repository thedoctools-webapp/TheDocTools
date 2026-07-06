// Root exception with typed context, cause chain, and serialization.
export type Severity = "info" | "warn" | "error" | "critical";

export type ErrorContext = {
  request_id?: string;
  correlation_id?: string;
  principal_id?: string;
  tenant_id?: string;
  route?: string;
  [k: string]: unknown;
};

export interface AppExceptionInit {
  code: string;
  status: number;
  message: string;
  userMessage?: string;
  severity?: Severity;
  retryable?: boolean;
  cause?: unknown;
  context?: ErrorContext;
}

export abstract class AppException extends Error {
  readonly code: string;
  readonly status: number;
  readonly severity: Severity;
  readonly retryable: boolean;
  readonly userMessage: string;
  readonly context: ErrorContext;
  readonly cause?: unknown;

  constructor(init: AppExceptionInit) {
    super(init.message);
    this.name = new.target.name;
    this.code = init.code;
    this.status = init.status;
    this.severity = init.severity ?? "error";
    this.retryable = init.retryable ?? false;
    this.userMessage = init.userMessage ?? init.message;
    this.context = init.context ?? {};
    this.cause = init.cause;
  }

  toJSON() {
    return {
      name: this.name,
      code: this.code,
      status: this.status,
      severity: this.severity,
      retryable: this.retryable,
      message: this.message,
      userMessage: this.userMessage,
      context: this.context,
    };
  }
}

export const isAppException = (e: unknown): e is AppException =>
  e instanceof AppException;
