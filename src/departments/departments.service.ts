import { Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { generateId } from "../common/util/id";

@Injectable()
export class DepartmentsService {
  constructor(private prisma: PrismaService) {}

  async findAll() {
    return this.prisma.department.findMany({
      include: {
        _count: { select: { agents: true, tasks: true } },
        members: true,
      },
      orderBy: { name: "asc" },
    });
  }

  async findById(id: string) {
    const d = await this.prisma.department.findUnique({
      where: { id },
      include: {
        agents: true,
        members: { include: { user: true } },
      },
    });
    if (!d) throw new NotFoundException("Department not found");
    return d;
  }

  async findByCode(code: string) {
    return this.prisma.department.findUnique({ where: { code } });
  }

  async create(data: { code: string; name: string; description?: string }) {
    const exists = await this.prisma.department.findUnique({ where: { code: data.code } });
    if (exists) throw new ConflictException("Department code already exists");
    return this.prisma.department.create({ data: { id: generateId(), ...data } });
  }

  async update(id: string, data: { name?: string; description?: string; status?: string; managerAgentId?: string }) {
    return this.prisma.department.update({ where: { id }, data });
  }

  async delete(id: string) {
    const d = await this.prisma.department.findUnique({ where: { id } });
    if (!d) throw new NotFoundException("Department not found");
    return this.prisma.department.delete({ where: { id } });
  }
}
