import { AppException, AppExceptionInit } from "../base/AppException";

export class InfrastructureException extends AppException {}

export class DatabaseException extends InfrastructureException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "db.error",
      status: 500,
      message: init.message ?? "Database error",
      ...init,
    });
  }
}

export class StorageException extends InfrastructureException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "storage.error",
      status: 502,
      message: init.message ?? "Storage error",
      retryable: true,
      ...init,
    });
  }
}

export class NetworkException extends InfrastructureException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "network.error",
      status: 504,
      message: init.message ?? "Network error",
      retryable: true,
      ...init,
    });
  }
}

export class TimeoutException extends InfrastructureException {
  constructor(init: Partial<AppExceptionInit> = {}) {
    super({
      code: init.code ?? "timeout.exceeded",
      status: 504,
      message: init.message ?? "Timeout",
      retryable: true,
      ...init,
    });
  }
}
