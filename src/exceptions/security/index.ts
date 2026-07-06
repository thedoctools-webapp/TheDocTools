import { AppException, AppExceptionInit } from "../base/AppException";

export class SecurityException extends AppException {}

export class AuthenticationException extends SecurityException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "auth.unauthenticated",
      status: 401,
      message: init.message ?? "Authentication required",
      severity: "warn",
      ...init,
    });
  }
}

export class AuthorizationException extends SecurityException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "authz.permission_denied",
      status: 403,
      message: init.message ?? "Permission denied",
      severity: "warn",
      ...init,
    });
  }
}

export class RateLimitException extends SecurityException {
  readonly retryAfterSeconds?: number;
  constructor(init: Partial<AppExceptionInit> & { retryAfterSeconds?: number } = {}) {
    super({
      code: init.code ?? "rate.limited",
      status: 429,
      message: init.message ?? "Too many requests",
      severity: "warn",
      retryable: true,
      ...init,
    });
    this.retryAfterSeconds = init.retryAfterSeconds;
  }
}
