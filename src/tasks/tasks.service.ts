import {
  Injectable,
  NotFoundException,
  ConflictException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { TaskStatus } from "../common/types";
import { generateId } from "../common/util/id";

@Injectable()
export class TasksService {
  constructor(private prisma: PrismaService) {}

  async findAll({ page = 1, pageSize = 20, search, departmentId, status, assignedAgentId }: any = {}) {
    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (search) {
      where.OR = [
        { title: { contains: search, mode: "insensitive" } },
        { description: { contains: search, mode: "insensitive" } },
      ];
    }
    if (departmentId) where.departmentId = departmentId;
    if (status) where.status = status;
    if (assignedAgentId) where.assignedAgentId = assignedAgentId;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.task.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { updatedAt: "desc" },
        include: {
          department: true,
          assignedAgent: true,
          assignedUser: true,
          parent: true,
          subtasks: true,
          deliverables: { include: { file: true } },
        },
      }),
      this.prisma.task.count({ where }),
    ]);

    return {
      data,
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findById(id: string) {
    const task = await this.prisma.task.findUnique({
      where: { id },
      include: {
        department: true,
        assignedAgent: true,
        assignedUser: true,
        creator: true,
        parent: true,
        subtasks: true,
        dependencies: { include: { dependsOnTask: true } },
        dependenciesOf: { include: { task: true } },
        comments: { include: { authorUser: true, authorAgent: true }, orderBy: { createdAt: "asc" } },
        attachments: { include: { file: true } },
        deliverables: { include: { file: true } },
        events: { orderBy: { createdAt: "desc" }, take: 50 },
      },
    });
    if (!task) throw new NotFoundException("Task not found");
    // Never expose password hashes in API responses
    if (task.creator) delete (task.creator as any).passwordHash;
    if (task.assignedUser) delete (task.assignedUser as any).passwordHash;
    return task;
  }

  async create(data: any, creatorUserId?: string) {
    const task = await this.prisma.task.create({
      data: {
        id: generateId(),
        title: data.title,
        description: data.description,
        creatorUserId,
        departmentId: data.departmentId,
        assignedAgentId: data.assignedAgentId,
        assignedUserId: data.assignedUserId,
        parentTaskId: data.parentTaskId,
        priority: data.priority || "Medium",
        status: data.status || "Draft",
        dueAt: data.dueAt ? new Date(data.dueAt) : null,
      },
      include: { department: true, assignedAgent: true },
    });
    await this.prisma.taskEvent.create({
      data: {
        id: generateId(),
        taskId: task.id,
        actorType: "user",
        actorId: creatorUserId || "system",
        eventType: "created",
        eventData: "{}",
      },
    });
    return task;
  }

  async update(id: string, data: any) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException("Task not found");
    return this.prisma.task.update({
      where: { id },
      data: {
        title: data.title,
        description: data.description,
        priority: data.priority,
        status: data.status,
        dueAt: data.dueAt !== undefined ? new Date(data.dueAt) : undefined,
        completedAt: data.status === "Completed" && !task.completedAt ? new Date() : task.completedAt,
      },
    });
  }

  async assign(id: string, assignedAgentId?: string, assignedUserId?: string) {
    const task = await this.prisma.task.findUnique({ where: { id } });
    if (!task) throw new NotFoundException("Task not found");
    return this.prisma.task.update({
      where: { id },
      data: {
        assignedAgentId,
        assignedUserId,
        status: "Assigned",
        startedAt: new Date(),
      },
      include: { assignedAgent: true, assignedUser: true },
    });
  }

  async addComment(taskId: string, authorUserId?: string, authorAgentId?: string, content: string = "") {
    return this.prisma.taskComment.create({
      data: { id: generateId(), taskId, authorUserId, authorAgentId, content },
      include: { authorUser: true, authorAgent: true },
    });
  }

  async addEvent(taskId: string, actorType: string, actorId: string, eventType: string, eventData?: any) {
    return this.prisma.taskEvent.create({
      data: { id: generateId(), taskId, actorType, actorId, eventType, eventData: eventData || {} },
    });
  }

  async delete(id: string) {
    return this.prisma.task.delete({ where: { id } });
  }
}
