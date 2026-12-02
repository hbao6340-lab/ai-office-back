import { Module } from "@nestjs/common";
import { TasksService } from "./tasks.service";
import { TasksController } from "./tasks.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { AgentsModule } from "../agents/agents.module";
import { DepartmentsModule } from "../departments/departments.module";
import { UsersModule } from "../users/users.module";
import { ApprovalsModule } from "../approvals/approvals.module";

@Module({
  imports: [PrismaModule, AgentsModule, DepartmentsModule, UsersModule, ApprovalsModule],
  providers: [TasksService],
  controllers: [TasksController],
  exports: [TasksService],
})
export class TasksModule {}
