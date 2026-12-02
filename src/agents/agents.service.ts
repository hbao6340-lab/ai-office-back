import { Injectable, NotFoundException, ConflictException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { generateId } from "../common/util/id";

@Injectable()
export class AgentsService {
  constructor(private prisma: PrismaService) {}

  async findAll({ departmentId }: any = {}) {
    return this.prisma.agent.findMany({
      where: departmentId ? { departmentId } : {},
      include: { department: true },
      orderBy: { displayName: "asc" },
    });
  }

  async findById(id: string) {
    const a = await this.prisma.agent.findUnique({
      where: { id },
      include: { department: true, permissions: true },
    });
    if (!a) throw new NotFoundException("Agent not found");
    return a;
  }

  async findByCode(code: string) {
    return this.prisma.agent.findUnique({ where: { agentCode: code } });
  }

  async create(data: any) {
    const exists = await this.prisma.agent.findUnique({ where: { agentCode: data.agentCode } });
    if (exists) throw new ConflictException("Agent code already exists");
    return this.prisma.agent.create({ data: { id: generateId(), ...data }, include: { department: true } });
  }

  async update(id: string, data: any) {
    return this.prisma.agent.update({ where: { id }, data });
  }

  async setStatus(id: string, status: string) {
    return this.prisma.agent.update({ where: { id }, data: { status } });
  }

  async delete(id: string) {
    const a = await this.prisma.agent.findUnique({ where: { id } });
    if (!a) throw new NotFoundException("Agent not found");
    return this.prisma.agent.delete({ where: { id } });
  }

  async grantPermission(agentId: string, permissionCode: string, scope: string, approvedBy?: string) {
    return this.prisma.agentPermission.create({
      data: { id: generateId(), agentId, permissionCode, scope, approvedBy },
    });
  }

  async revokePermission(agentId: string, permissionCode: string, scope: string) {
    return this.prisma.agentPermission.delete({
      where: { agentId_permissionCode_scope: { agentId, permissionCode, scope } },
    });
  }
}
