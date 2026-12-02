import { Module } from "@nestjs/common";
import { AppConfigModule } from "./config/config.module";
import { PrismaModule } from "./prisma/prisma.module";
import { AuthModule } from "./auth/auth.module";
import { UsersModule } from "./users/users.module";
import { RolesModule } from "./roles/roles.module";
import { PermissionsModule } from "./permissions/permissions.module";
import { DepartmentsModule } from "./departments/departments.module";
import { AgentsModule } from "./agents/agents.module";
import { TasksModule } from "./tasks/tasks.module";
import { ApprovalsModule } from "./approvals/approvals.module";
import { DocumentsModule } from "./documents/documents.module";
import { AiProvidersModule } from "./ai-providers/ai-providers.module";
import { DossiersModule } from "./dossiers/dossiers.module";

@Module({
  imports: [
    AppConfigModule,
    PrismaModule,
    AuthModule,
    UsersModule,
    RolesModule,
    PermissionsModule,
    DepartmentsModule,
    AgentsModule,
    TasksModule,
    ApprovalsModule,
    DocumentsModule,
    AiProvidersModule,
    DossiersModule,
  ],
  controllers: [],
  providers: [],
})
export class AppModule {}
