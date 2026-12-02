import { Module } from "@nestjs/common";
import { AgentsService } from "./agents.service";
import { AgentsController } from "./agents.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { AgentExecutionService } from "./agent-execution.service";
import { AiProvidersModule } from "../ai-providers/ai-providers.module";

@Module({
  imports: [PrismaModule, AiProvidersModule],
  providers: [AgentsService, AgentExecutionService],
  controllers: [AgentsController],
  exports: [AgentsService, AgentExecutionService],
})
export class AgentsModule {}
