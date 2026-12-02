import {
  Injectable,
  UnauthorizedException,
  Logger,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { JwtService } from "@nestjs/jwt";
import { PrismaService } from "../prisma/prisma.service";
import * as argon2 from "argon2";
import { configService } from "../config/config.service";
import { generateId } from "../common/util/id";

export interface TokenPair {
  accessToken: string;
  refreshToken: string;
}

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(private prisma: PrismaService, private jwt: JwtService) {}

  async validateUser(username: string, password: string) {
    const user = await this.prisma.user.findUnique({ where: { username } });
    if (!user) return null;
    const valid = await argon2.verify(user.passwordHash, password);
    if (!valid) return null;
    const { passwordHash, ...result } = user;
    return result;
  }

  async login(user: any): Promise<TokenPair> {
    const payload = {
      sub: user.id,
      email: user.email,
      username: user.username,
      role: user.role,
      departmentId: user.departmentId,
    };
    const accessToken = this.jwt.sign(payload);
    const refreshToken = this.jwt.sign(
      { sub: user.id, type: "refresh" },
      {
        secret: process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-me-32-chars",
        expiresIn: process.env.JWT_REFRESH_TTL || "7d",
      },
    );

    // record last login
    await this.prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    });

    return { accessToken, refreshToken };
  }

  async register(dto: { email: string; username: string; password: string; fullName: string }) {
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) {
      throw new ConflictException("Email or username already exists");
    }

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        id: generateId(),
        email: dto.email,
        username: dto.username,
        passwordHash,
        fullName: dto.fullName,
        status: "Active",
      },
    });
    const { passwordHash: _, ...result } = user;
    return result;
  }

  async refresh(refreshToken: string): Promise<TokenPair> {
    try {
      const payload = this.jwt.verify(refreshToken, {
        secret: configService.get("jwtRefreshSecret"),
      });
      if (payload.type !== "refresh") {
        throw new UnauthorizedException("Invalid refresh token");
      }
      const user = await this.prisma.user.findUnique({ where: { id: payload.sub } });
      if (!user || user.status !== "Active") {
        throw new UnauthorizedException("User not found or inactive");
      }
      return this.login(user);
    } catch (err) {
      throw new UnauthorizedException("Invalid or expired refresh token");
    }
  }

  async logout(userId: string) {
    // Stateless JWT: no server-side session to invalidate by default.
    // Refresh tokens are short-lived; clients discard them on logout.
    this.logger.log(`User ${userId} logged out`);
    return { success: true };
  }

  async me(userId: string) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true, department: true } },
      },
    });
    if (!user) throw new UnauthorizedException("User not found");
    const { passwordHash, ...result } = user;
    return result;
  }

  async isInitialized() {
    const ceoRole = await this.prisma.role.findUnique({ where: { code: "CEO" } });
    if (!ceoRole) return false;
    const ceoUser = await this.prisma.user.findFirst({
      where: { userRoles: { some: { roleId: ceoRole.id } } },
    });
    return !!ceoUser;
  }

  async setupCEO(dto: {
    email: string;
    username: string;
    password: string;
    fullName: string;
    setupToken: string;
  }) {
    if (dto.setupToken !== (process.env.INITIAL_SETUP_TOKEN || "dev-setup-token")) {
      throw new UnauthorizedException("Invalid setup token");
    }
    const initialized = await this.isInitialized();
    if (initialized) {
      throw new ConflictException("Organization already initialized");
    }
    const existing = await this.prisma.user.findFirst({
      where: { OR: [{ email: dto.email }, { username: dto.username }] },
    });
    if (existing) throw new ConflictException("Email or username already exists");

    const ceoRole = await this.prisma.role.findUnique({ where: { code: "CEO" } });
    if (!ceoRole) throw new Error("CEO role not found. Run seed first.");

    const passwordHash = await argon2.hash(dto.password);
    const user = await this.prisma.user.create({
      data: {
        id: generateId(),
        email: dto.email,
        username: dto.username,
        passwordHash,
        fullName: dto.fullName,
        status: "Active",
      },
    });
    await this.prisma.userRole.create({
      data: { id: generateId(), userId: user.id, roleId: ceoRole.id },
    });
    const { passwordHash: _, ...result } = user;
    return result;
  }
}
