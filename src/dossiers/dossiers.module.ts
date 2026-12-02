import { Module } from "@nestjs/common";
import { DossiersService } from "./dossiers.service";
import { DossiersController } from "./dossiers.controller";
import { ReconciliationService } from "./reconciliation.service";
import { ReconciliationController } from "./reconciliation.controller";
import { PrismaModule } from "../prisma/prisma.module";
import { AgentsModule } from "../agents/agents.module";
import { DepartmentsModule } from "../departments/departments.module";
import { UsersModule } from "../users/users.module";
import { DocumentsModule } from "../documents/documents.module";

@Module({
  imports: [PrismaModule, AgentsModule, DepartmentsModule, UsersModule, DocumentsModule],
  providers: [DossiersService, ReconciliationService],
  controllers: [DossiersController, ReconciliationController],
  exports: [DossiersService, ReconciliationService],
})
export class DossiersModule {}
