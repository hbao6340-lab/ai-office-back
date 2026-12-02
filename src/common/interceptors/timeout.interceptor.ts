import {
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Injectable,
} from "@nestjs/common";
import { Observable, throwError, TimeoutError } from "rxjs";
import { catchError, timeout } from "rxjs/operators";
import { AppError } from "../exceptions/app-error";
import { configService } from "../../config/config.service";

@Injectable()
export class TimeoutInterceptor implements NestInterceptor {
  intercept(context: ExecutionContext, next: CallHandler): Observable<any> {
    const request = context.switchToHttp().getRequest();
    const defaultTimeoutMs = 30000;
    const routeTimeoutMs = Number(request.headers["x-timeout-ms"]) || defaultTimeoutMs;

    return next.handle().pipe(
      timeout(routeTimeoutMs),
      catchError((err) => {
        if (err instanceof TimeoutError) {
          return throwError(
            () => new AppError("Request timeout", 504, "REQUEST_TIMEOUT"),
          );
        }
        return throwError(() => err);
      }),
    );
  }
}
