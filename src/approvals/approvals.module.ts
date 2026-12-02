import { Module } from "@nestjs/common";
import { ApprovalsService } from "./approvals.service";
import { ApprovalsController } from "./approvals.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { AgentsModule } from "../agents/agents.module";
import { DepartmentsModule } from "../departments/departments.module";
import { UsersModule } from "../users/users.module";
import { DocumentsModule } from "../documents/documents.module";

@Module({
  imports: [PrismaModule, AgentsModule, DepartmentsModule, UsersModule, DocumentsModule],
  providers: [ApprovalsService],
  controllers: [ApprovalsController],
  exports: [ApprovalsService],
})
export class ApprovalsModule {}
