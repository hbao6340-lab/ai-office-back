import {
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { RoleCode } from "../common/types";
import { generateId } from "../common/util/id";

@Injectable()
export class UsersService {
  constructor(private prisma: PrismaService) {}

  async findAll({ page = 1, pageSize = 20, search }: any = {}) {
    // roleCode param kept for compatibility
    const skip = (page - 1) * pageSize;
    const where = search
      ? {
          OR: [
            { email: { contains: search, mode: "insensitive" } },
            { username: { contains: search, mode: "insensitive" } },
            { fullName: { contains: search, mode: "insensitive" } },
          ],
        }
      : {};

    const [data, total] = await this.prisma.$transaction([
      this.prisma.user.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { createdAt: "desc" },
        include: {
          userRoles: { include: { role: true, department: true } },
        },
      }),
      this.prisma.user.count({ where }),
    ]);

    return {
      data: data.map(({ passwordHash, ...u }) => u),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findById(id: string) {
    const user = await this.prisma.user.findUnique({
      where: { id },
      include: {
        userRoles: { include: { role: true, department: true } },
      },
    });
    if (!user) throw new NotFoundException("User not found");
    const { passwordHash, ...result } = user;
    return result;
  }

  async findByEmail(email: string) {
    return this.prisma.user.findUnique({ where: { email } });
  }

  async update(id: string, data: any) {
    const user = await this.prisma.user.findUnique({ where: { id } });
    if (!user) throw new NotFoundException("User not found");

    if (data.email && data.email !== user.email) {
      const exists = await this.prisma.user.findUnique({ where: { email: data.email } });
      if (exists) throw new ConflictException("Email already in use");
    }
    if (data.username && data.username !== user.username) {
      const exists = await this.prisma.user.findUnique({ where: { username: data.username } });
      if (exists) throw new ConflictException("Username already in use");
    }

    return this.prisma.user.update({
      where: { id },
      data,
      include: { userRoles: { include: { role: true, department: true } } },
    });
  }

  async assignRole(userId: string, roleCode: RoleCode, departmentId?: string) {
    const role = await this.prisma.role.findUnique({ where: { code: roleCode } });
    if (!role) throw new NotFoundException("Role not found");

    return this.prisma.userRole.upsert({
      where: { userId_roleId_departmentId: { userId, roleId: role.id, departmentId: departmentId || "" } },
      update: {},
      create: { id: generateId(), userId, roleId: role.id, departmentId },
      include: { role: true, department: true },
    });
  }

  async removeRole(userId: string, roleId: string, departmentId?: string) {
    return this.prisma.userRole.deleteMany({
      where: { userId, roleId, departmentId },
    });
  }

  async delete(id: string) {
    return this.prisma.user.delete({ where: { id } });
  }
}
