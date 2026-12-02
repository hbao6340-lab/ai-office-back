import { Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { generateId } from "../common/util/id";

@Injectable()
export class PermissionsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.permission.findMany({ orderBy: [{ resource: "asc" }, { action: "asc" }] });
  }

  async findById(id: string) {
    const p = await this.prisma.permission.findUnique({ where: { id } });
    if (!p) throw new NotFoundException("Permission not found");
    return p;
  }

  async create(data: { code: string; resource: string; action: string; description?: string }) {
    const exists = await this.prisma.permission.findUnique({ where: { code: data.code } });
    if (exists) throw new ConflictException("Permission code already exists");
    return this.prisma.permission.create({ data: { id: generateId(), ...data } });
  }

  async update(id: string, data: { code?: string; resource?: string; action?: string; description?: string }) {
    return this.prisma.permission.update({ where: { id }, data });
  }

  async delete(id: string) {
    const p = await this.prisma.permission.findUnique({ where: { id } });
    if (!p) throw new NotFoundException("Permission not found");
    return this.prisma.permission.delete({ where: { id } });
  }
}
