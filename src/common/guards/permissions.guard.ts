import {
  CanActivate,
  ExecutionContext,
  Injectable,
  ForbiddenException,
} from "@nestjs/common";
import { Reflector } from "@nestjs/core";
import { PrismaService } from "../../prisma/prisma.service";
import { AppError } from "../exceptions/app-error";
import { RoleCode } from "../../common/types"; // placeholder (resolved via tsconfig path)

export const PERMISSIONS_KEY = "permissions";
export const ROLES_KEY = "roles";
export const REQUIRE_OWNER_OR_PERMISSION = "requireOwnerOrPermission";

export interface RequiredPermissions {
  permissions: string[];
  roles?: RoleCode[];
}

@Injectable()
export class PermissionsGuard implements CanActivate {
  constructor(
    private reflector: Reflector,
    private prisma: PrismaService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const requiredPermissions = this.reflector.get<string[]>(
      PERMISSIONS_KEY,
      context.getHandler(),
    );
    const requiredRoles = this.reflector.get<RoleCode[]>(ROLES_KEY, context.getHandler());

    const request = context.switchToHttp().getRequest();
    const user = request.user as {
      userId: string;
      role: string;
      departmentId?: string;
      permissions: string[];
    } | undefined;

    if (!user) {
      throw new AppError("Authentication required", 401, "UNAUTHENTICATED");
    }

    // CEO and SystemAdministrator bypass role/permission checks (subject to lawful access policies)
    if (user.role === "CEO" || user.role === "SystemAdministrator") {
      return true;
    }

    // Role check
    if (requiredRoles && requiredRoles.length && !requiredRoles.includes(user.role as RoleCode)) {
      throw new ForbiddenException("Insufficient role");
    }

    // Permission check
    if (requiredPermissions && requiredPermissions.length) {
      const hasPermission = requiredPermissions.some((p) =>
        user.permissions.includes(p),
      );
      if (!hasPermission) {
        throw new ForbiddenException("Insufficient permissions");
      }
    }

    return true;
  }
}
