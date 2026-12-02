import { Injectable, Logger, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { AiProviderService, ChatMessage } from "../ai-providers/ai-provider.service";
import { generateId } from "../common/util/id";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";

@Injectable()
export class AgentExecutionService {
  private readonly logger = new Logger(AgentExecutionService.name);

  constructor(private prisma: PrismaService, private aiProvider: AiProviderService) {}

  async executeTask(agentId: string, taskId: string) {
    const [agent, task] = await Promise.all([
      this.prisma.agent.findUnique({ where: { id: agentId } }),
      this.prisma.task.findUnique({ where: { id: taskId } }),
    ]);
    if (!agent) throw new NotFoundException("Agent not found");
    if (!task) throw new NotFoundException("Task not found");
    if (!agent.isEnabled) throw new BadRequestException("Agent is disabled");

    await this.prisma.agent.update({ where: { id: agentId }, data: { status: "Working" } });
    await this.prisma.task.update({ where: { id: taskId }, data: { status: "InProgress", startedAt: new Date() } });
    await this.prisma.taskEvent.create({
      data: { id: generateId(), taskId, actorType: "agent", actorId: agentId, eventType: "started", eventData: "{}" },
    });

    const systemPrompt = agent.systemPrompt || "Bạn là một nhân viên AI của văn phòng.";
    const messages: ChatMessage[] = [
      { role: "system", content: systemPrompt },
      {
        role: "user",
        content: `NHIỆM VỤ: ${task.title}\nMÔ TẢ: ${task.description || "(không có)"}\nPHÒNG BAN: ${task.departmentId}\nHẠN GIỜ: ${task.dueAt || "(không)"}\n\nHãy thực hiện nhiệm vụ và trả về kết quả công việc. Nếu cần thông tin bổ sung, hãy nêu rõ.`,
      },
    ];

    let result;
    try {
      result = await this.aiProvider.chat(messages, { agentId, temperature: 0.7 });
    } catch (err: any) {
      await this.fail(agentId, taskId, `Provider error: ${err.message}`);
      throw new BadRequestException("AI provider unavailable");
    }

    if (!result.text) {
      // Provider unavailable - report honestly, do not fabricate completed work.
      await this.fail(agentId, taskId, "AI provider không khả năng. Vui lòng cấu hình nhà cung cấp AI (Ollama/OpenAI/Anthropic) và thử lại.");
      throw new BadRequestException("AI provider is not available. No output was fabricated.");
    }

    // Save output as a generated file + deliverable (draft, pending approval)
    const outDir = path.resolve(process.cwd(), "uploads");
    if (!fs.existsSync(outDir)) fs.mkdirSync(outDir, { recursive: true });
    const storedName = `agent-${agent.agentCode}-task-${task.id}-${Date.now()}.txt`;
    const storagePath = path.join(outDir, storedName);
    fs.writeFileSync(storagePath, result.text);

    const file = await this.prisma.file.create({
      data: {
        id: generateId(),
        originalName: `deliverable-task-${task.id}.txt`,
        storedName,
        storageKey: storagePath,
        mimeType: "text/plain",
        fileSize: Buffer.byteLength(result.text, "utf8"),
        checksum: crypto.createHash("sha256").update(result.text).digest("hex"),
        uploadedByAgentId: agentId,
        departmentId: task.departmentId,
        sensitivityLevel: "Internal",
      },
    });

    await this.prisma.taskDeliverable.create({
      data: {
        id: generateId(),
        taskId,
        fileId: file.id,
        description: `Kết quả thực hiện từ ${agent.displayName}`,
        version: 1,
        reviewStatus: "Pending",
      },
    });

    await this.prisma.task.update({
      where: { id: taskId },
      data: { status: "WaitingForCEOApproval", completedAt: new Date() },
    });

    await this.prisma.aiUsageRecord.create({
      data: {
        id: generateId(),
        agentId,
        provider: result.provider,
        model: result.model,
        inputTokens: result.inputTokens || 0,
        outputTokens: result.outputTokens || 0,
        estimatedCost: result.estimatedCost || 0,
        taskId,
      },
    });

    await this.prisma.agent.update({ where: { id: agentId }, data: { status: "Idle" } });
    await this.prisma.taskEvent.create({
      data: { id: generateId(), taskId, actorType: "agent", actorId: agentId, eventType: "completed", eventData: JSON.stringify({ deliverable: true }) },
    });

    return { taskId, agentId, deliverable: true, text: result.text };
  }

  private async fail(agentId: string, taskId: string, reason: string) {
    await this.prisma.agent.update({ where: { id: agentId }, data: { status: "Failed" } });
    await this.prisma.task.update({ where: { id: taskId }, data: { status: "Failed" } });
    await this.prisma.taskEvent.create({
      data: { id: generateId(), taskId, actorType: "agent", actorId: agentId, eventType: "failed", eventData: JSON.stringify({ reason }) },
    });
    this.logger.error(`Agent ${agentId} failed task ${taskId}: ${reason}`);
  }
}
