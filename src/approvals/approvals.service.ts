import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { generateId } from "../common/util/id";
import { createHash } from "crypto";

@Injectable()
export class ApprovalsService {
  constructor(private prisma: PrismaService) {}

  async findAll({ page = 1, pageSize = 20, status, departmentId }: any = {}) {
    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (status) where.status = status;
    if (departmentId) where.departmentId = departmentId;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.approvalRequest.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { submittedAt: "desc" },
        include: {
          requesterAgent: true,
          requesterUser: true,
          department: true,
          task: true,
          decisions: { include: { approverUser: true } },
          attachments: { include: { file: true } },
        },
      }),
      this.prisma.approvalRequest.count({ where }),
    ]);

    return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findById(id: string) {
    const r = await this.prisma.approvalRequest.findUnique({
      where: { id },
      include: {
        requesterAgent: true,
        requesterUser: true,
        department: true,
        task: true,
        decisions: { include: { approverUser: true } },
        attachments: { include: { file: true } },
      },
    });
    if (!r) throw new NotFoundException("Approval request not found");
    return r;
  }

  async create(data: any) {
    const payloadHash = data.payload ? createHash("sha256").update(JSON.stringify(data.payload)).digest("hex") : undefined;
    const request = await this.prisma.approvalRequest.create({
      data: {
        id: generateId(),
        title: data.title,
        description: data.description,
        requesterAgentId: data.requesterAgentId,
        requesterUserId: data.requesterUserId,
        departmentId: data.departmentId,
        taskId: data.taskId,
        actionType: data.actionType,
        riskLevel: data.riskLevel || "Medium",
        targetVersion: data.targetVersion,
        payloadHash,
        status: "Pending",
      },
      include: { requesterAgent: true, requesterUser: true, department: true },
    });

    // notify CEO / approvers (best effort)
    await this.prisma.notification.create({
      data: {
        id: generateId(),
        title: "Yêu cầu phê duyệt mới",
        message: data.title,
        notificationType: "approval",
      },
    });

    return request;
  }

  async decide(id: string, userId: string, decision: string, comments?: string, approvedPayloadHash?: string) {
    const request = await this.prisma.approvalRequest.findUnique({ where: { id } });
    if (!request) throw new NotFoundException("Approval request not found");
    if (request.status !== "Pending") throw new ConflictException("Already resolved");

    const updated = await this.prisma.approvalRequest.update({
      where: { id },
      data: {
        status: decision as any,
        resolvedAt: new Date(),
        resolvedByUserId: userId,
      },
    });

    await this.prisma.approvalDecision.create({
      data: {
        id: generateId(),
        approvalRequestId: id,
        approverUserId: userId,
        decision,
        comments,
        approvedPayloadHash,
      },
    });

    return updated;
  }

  async delete(id: string) {
    const r = await this.prisma.approvalRequest.findUnique({ where: { id } });
    if (!r) throw new NotFoundException("Approval request not found");
    if (r.status !== "Pending") throw new ConflictException("Cannot delete a resolved request");
    return this.prisma.approvalRequest.delete({ where: { id } });
  }
}
