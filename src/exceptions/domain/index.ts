import { AppException, AppExceptionInit } from "../base/AppException";

export class DomainException extends AppException {}

export class ValidationException extends DomainException {
  readonly errors?: Array<{ path: string; code: string; message: string }>;
  constructor(
    init: Partial<AppExceptionInit> & {
      errors?: Array<{ path: string; code: string; message: string }>;
    } = {},
  ) {
    super({
      code: init.code ?? "validation.field_invalid",
      status: init.status ?? 422,
      message: init.message ?? "Validation failed",
      severity: init.severity ?? "warn",
      ...init,
    });
    this.errors = init.errors;
  }
}

export class BusinessRuleException extends DomainException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "business.rule_violation",
      status: init.status ?? 422,
      message: init.message ?? "Business rule violated",
      severity: "warn",
      ...init,
    });
  }
}

export class NotFoundException extends DomainException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "not_found.resource",
      status: 404,
      message: init.message ?? "Resource not found",
      severity: "info",
      ...init,
    });
  }
}

export class ConflictException extends DomainException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "conflict.version",
      status: 409,
      message: init.message ?? "Conflict",
      severity: "warn",
      ...init,
    });
  }
}
