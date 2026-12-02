import {
  NestInterceptor,
  ExecutionContext,
  CallHandler,
  Injectable,
} from "@nestjs/common";
import { Observable } from "rxjs";
import { map } from "rxjs/operators";
import { configService } from "../../config/config.service";

interface ResponseEnvelope<T> {
  statusCode: number;
  message: string;
  timestamp: string;
  path: string;
  data: T;
}

@Injectable()
export class TransformInterceptor<T>
  implements NestInterceptor<T, ResponseEnvelope<T>>
{
  intercept(context: ExecutionContext, next: CallHandler): Observable<ResponseEnvelope<T>> {
    const request = context.switchToHttp().getRequest();
    const now = new Date().toISOString();

    return next.handle().pipe(
      map((data) => ({
        statusCode: 200,
        message: "Success",
        timestamp: now,
        path: request.url,
        data,
      })),
    );
  }
}
