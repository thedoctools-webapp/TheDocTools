import { AppException, AppExceptionInit } from "../base/AppException";

export class SystemException extends AppException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "system.unexpected",
      status: 500,
      message: init.message ?? "System error",
      severity: "critical",
      ...init,
    });
  }
}

export class ConfigurationException extends SystemException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "config.invalid",
      status: 500,
      message: init.message ?? "Configuration error",
      severity: "critical",
      ...init,
    });
  }
}

export class UnexpectedException extends SystemException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "system.unexpected",
      status: 500,
      message: init.message ?? "Unexpected error",
      severity: "critical",
      ...init,
    });
  }
}
