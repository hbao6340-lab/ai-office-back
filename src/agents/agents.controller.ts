import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { AgentsService } from "./agents.service";
import { AgentExecutionService } from "./agent-execution.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { RoleCode } from "../common/types";

@Controller("agents")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class AgentsController {
  constructor(private agentsService: AgentsService, private execution: AgentExecutionService) {}

  @Get()
  @RequirePermissions(["agent.read"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async list(@Query() query: any) {
    return this.agentsService.findAll(query);
  }

  @Get(":id")
  @RequirePermissions(["agent.read"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async get(@Param("id") id: string) {
    return this.agentsService.findById(id);
  }

  @Post()
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator"])
  async create(@Body() body: any) {
    return this.agentsService.create(body);
  }

  @Patch(":id")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator"])
  async update(@Param("id") id: string, @Body() body: any) {
    return this.agentsService.update(id, body);
  }

  @Post(":id/pause")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async pause(@Param("id") id: string) {
    return this.agentsService.setStatus(id, "Paused");
  }

  @Post(":id/resume")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async resume(@Param("id") id: string) {
    return this.agentsService.setStatus(id, "Idle");
  }

  @Delete(":id")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.agentsService.delete(id);
  }

  @Post(":id/execute/:taskId")
  @RequirePermissions(["task.update"], ["CEO", "ChiefOfStaff", "DepartmentManager"])
  async execute(@Param("id") agentId: string, @Param("taskId") taskId: string) {
    return this.execution.executeTask(agentId, taskId);
  }

  @Post(":id/permissions")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator"])
  async grant(@Param("id") id: string, @Body() body: { permissionCode: string; scope?: string; approvedBy?: string }) {
    return this.agentsService.grantPermission(id, body.permissionCode, body.scope || "department", body.approvedBy);
  }

  @Delete(":id/permissions/:permissionCode")
  @RequirePermissions(["agent.manage"], ["CEO", "SystemAdministrator"])
  async revoke(@Param("id") id: string, @Param("permissionCode") permissionCode: string, @Query("scope") scope = "department") {
    return this.agentsService.revokePermission(id, permissionCode, scope);
  }
}
