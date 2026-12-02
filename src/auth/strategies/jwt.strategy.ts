import { ExtractJwt, Strategy } from "passport-jwt";
import { Injectable, UnauthorizedException } from "@nestjs/common";
import { PassportStrategy } from "@nestjs/passport";
import { PrismaService } from "../../prisma/prisma.service";
import { configService } from "../../config/config.service";
import { RoleCode } from "../../common/types";

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, "jwt") {
  constructor(private prisma: PrismaService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      ignoreExpiration: false,
      secretOrKey: process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-me-32-chars",
    });
  }

  async validate(payload: any) {
    const user = await this.prisma.user.findUnique({
      where: { id: payload.sub },
      include: {
        userRoles: {
          include: {
            role: { include: { rolePerms: { include: { permission: true } } } },
            department: true,
          },
        },
      },
    });
    if (!user || user.status !== "Active") {
      throw new UnauthorizedException("User not found or inactive");
    }

    const primaryRole = user.userRoles[0]?.role;
    const permissions: string[] = [];
    let departmentId: string | undefined;

    for (const ur of user.userRoles) {
      if (ur.role.rolePerms) {
        for (const rp of ur.role.rolePerms) {
          if (rp.permission) permissions.push(rp.permission.code);
        }
      }
      if (ur.departmentId) departmentId = ur.departmentId;
    }

    return {
      sub: user.id,
      userId: user.id,
      email: user.email,
      username: user.username,
      fullName: user.fullName,
      role: (primaryRole?.code as RoleCode) || "DepartmentSpecialist",
      departmentId,
      permissions: [...new Set(permissions)],
      status: user.status,
    };
  }
}
