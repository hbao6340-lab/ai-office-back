import {
  ExceptionFilter,
  Catch,
  ArgumentsHost,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { MulterError } from "multer";

@Catch(MulterError)
export class DocumentProcessingExceptionFilter implements ExceptionFilter {
  private readonly logger = new Logger(DocumentProcessingExceptionFilter.name);

  catch(exception: MulterError, host: ArgumentsHost) {
    const ctx = host.switchToHttp();
    const response = ctx.getResponse();

    let statusCode = HttpStatus.BAD_REQUEST;
    let message = "File upload error";

    switch (exception.code) {
      case "LIMIT_FILE_SIZE":
        statusCode = HttpStatus.PAYLOAD_TOO_LARGE;
        message = "File too large";
        break;
      case "LIMIT_FILE_COUNT":
        statusCode = HttpStatus.BAD_REQUEST;
        message = "Too many files";
        break;
      case "LIMIT_UNEXPECTED_FILE":
        statusCode = HttpStatus.BAD_REQUEST;
        message = "Unexpected file field";
        break;
      default:
        message = exception.message;
    }

    this.logger.warn(`DocumentProcessingError: ${message}`);

    response.status(statusCode).json({
      statusCode,
      message,
      error: "DOCUMENT_PROCESSING_ERROR",
      timestamp: new Date().toISOString(),
    });
  }
}
