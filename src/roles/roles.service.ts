import {
  Injectable,
  NotFoundException,
  ConflictException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { generateId } from "../common/util/id";

@Injectable()
export class RolesService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.role.findMany({
      include: {
        rolePerms: { include: { permission: true } },
        _count: { select: { userRoles: true } },
      },
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string) {
    const role = await this.prisma.role.findUnique({
      where: { id },
      include: { rolePerms: { include: { permission: true } } },
    });
    if (!role) throw new NotFoundException("Role not found");
    return role;
  }

  async findByCode(code: string) {
    return this.prisma.role.findUnique({ where: { code } });
  }

  async create(data: { name: string; code: string; description?: string; isSystemRole?: boolean }) {
    const exists = await this.prisma.role.findUnique({ where: { code: data.code } });
    if (exists) throw new ConflictException("Role code already exists");
    return this.prisma.role.create({
      data: {
        id: generateId(),
        name: data.name,
        code: data.code,
        description: data.description,
        isSystemRole: data.isSystemRole || false,
      },
      include: { rolePerms: { include: { permission: true } } },
    });
  }

  async update(id: string, data: { name?: string; description?: string; isSystemRole?: boolean }) {
    return this.prisma.role.update({ where: { id }, data });
  }

  async delete(id: string) {
    const role = await this.prisma.role.findUnique({ where: { id } });
    if (!role) throw new NotFoundException("Role not found");
    if (role.isSystemRole) throw new Error("Cannot delete a system role");
    return this.prisma.role.delete({ where: { id } });
  }

  async grantPermission(roleId: string, permissionCode: string) {
    const permission = await this.prisma.permission.findUnique({ where: { code: permissionCode } });
    if (!permission) throw new NotFoundException("Permission not found");
    return this.prisma.rolePermission.upsert({
      where: { roleId_permissionId: { roleId, permissionId: permission.id } },
      update: {},
      create: { id: generateId(), roleId, permissionId: permission.id },
    });
  }

  async revokePermission(roleId: string, permissionId: string) {
    return this.prisma.rolePermission.delete({ where: { roleId_permissionId: { roleId, permissionId } } });
  }
}
