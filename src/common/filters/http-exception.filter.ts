import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { AppError } from "../exceptions/app-error";

@Catch()
export class HttpExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(HttpExceptionFilter.name);

  catch(exception: unknown, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();
    const request = ctx.getRequest();

    let statusCode = HttpStatus.INTERNAL_SERVER_ERROR;
    let message = "Internal server error";
    let errorCode = "INTERNAL_SERVER_ERROR";
    let details: Record<string, unknown> | undefined;

    if (exception instanceof AppError) {
      statusCode = exception.getStatus();
      const res = exception.getResponse() as any;
      message = res.message || message;
      errorCode = res.errorCode || errorCode;
      details = res.details;
      this.logger.warn(`AppError ${errorCode}: ${message}`, exception.stack);
    } else if (exception instanceof HttpException) {
      statusCode = exception.getStatus();
      const res = exception.getResponse() as any;
      message = typeof res === "string" ? res : (res.message || message);
      errorCode = exception.constructor.name;
      this.logger.warn(`HttpException ${statusCode}: ${message}`);
    } else {
      this.logger.error(`Unhandled exception: ${message}`, (exception as Error)?.stack);
    }

    response.status(statusCode).json({
      statusCode,
      message,
      error: errorCode,
      details,
      timestamp: new Date().toISOString(),
      path: request.url,
    });
  }
}
