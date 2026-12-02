import {
  CanActivate,
  ExecutionContext,
  Injectable,
} from "@nestjs/common";
import { AppError } from "../exceptions/app-error";

@Injectable()
export class AuthGuard implements CanActivate {
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest();
    const user = request.user;
    if (!user) {
      throw new AppError("Authentication required", 401, "UNAUTHENTICATED");
    }
    return true;
  }
}
