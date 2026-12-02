import { Module } from "@nestjs/common";
import { DocumentsService } from "./documents.service";
import { DocumentsController } from "./documents.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { AgentsModule } from "../agents/agents.module";
import { DepartmentsModule } from "../departments/departments.module";
import { UsersModule } from "../users/users.module";

@Module({
  imports: [PrismaModule, AgentsModule, DepartmentsModule, UsersModule],
  providers: [DocumentsService],
  controllers: [DocumentsController],
  exports: [DocumentsService],
})
export class DocumentsModule {}
