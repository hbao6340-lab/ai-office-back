import { HttpException, HttpStatus } from "@nestjs/common";

export class AppError extends HttpException {
  constructor(
    message: string,
    statusCode: number = HttpStatus.INTERNAL_SERVER_ERROR,
    public readonly errorCode: string = "APP_ERROR",
    public readonly details?: Record<string, unknown>,
  ) {
    super(
      {
        statusCode,
        message,
        errorCode,
        details,
        timestamp: new Date().toISOString(),
      },
      statusCode,
    );
  }
}

export class NotFoundError extends AppError {
  constructor(message: string = "Resource not found", details?: Record<string, unknown>) {
    super(message, HttpStatus.NOT_FOUND, "NOT_FOUND", details);
  }
}

export class ConflictError extends AppError {
  constructor(message: string = "Resource conflict", details?: Record<string, unknown>) {
    super(message, HttpStatus.CONFLICT, "CONFLICT", details);
  }
}

export class ValidationError extends AppError {
  constructor(message: string = "Validation failed", details?: Record<string, unknown>) {
    super(message, HttpStatus.BAD_REQUEST, "VALIDATION_ERROR", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message: string = "Unauthorized", details?: Record<string, unknown>) {
    super(message, HttpStatus.UNAUTHORIZED, "UNAUTHORIZED", details);
  }
}

export class ForbiddenError extends AppError {
  constructor(message: string = "Forbidden", details?: Record<string, unknown>) {
    super(message, HttpStatus.FORBIDDEN, "FORBIDDEN", details);
  }
}

export class TooManyRequestsError extends AppError {
  constructor(message: string = "Too many requests", details?: Record<string, unknown>) {
    super(message, HttpStatus.TOO_MANY_REQUESTS, "TOO_MANY_REQUESTS", details);
  }
}
