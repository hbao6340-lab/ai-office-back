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
import { TasksService } from "./tasks.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RoleCode } from "../common/types";

@Controller("tasks")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class TasksController {
  constructor(private tasksService: TasksService) {}

  @Get()
  @RequirePermissions(["task.read"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist"])
  async list(@Query() query: any) {
    return this.tasksService.findAll(query);
  }

  @Get(":id")
  @RequirePermissions(["task.read"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist"])
  async get(@Param("id") id: string) {
    return this.tasksService.findById(id);
  }

  @Post()
  @RequirePermissions(["task.create"], ["CEO", "ChiefOfStaff", "DepartmentManager"])
  async create(@Body() body: any, @CurrentUser() user: any) {
    return this.tasksService.create(body, user.userId);
  }

  @Patch(":id")
  @RequirePermissions(["task.update"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist"])
  async update(@Param("id") id: string, @Body() body: any) {
    return this.tasksService.update(id, body);
  }

  @Post(":id/assign")
  @RequirePermissions(["task.assign"], ["CEO", "ChiefOfStaff", "DepartmentManager"])
  async assign(
    @Param("id") id: string,
    @Body() body: { assignedAgentId?: string; assignedUserId?: string },
  ) {
    return this.tasksService.assign(id, body.assignedAgentId, body.assignedUserId);
  }

  @Post(":id/comments")
  @RequirePermissions(["task.update"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist"])
  async comment(
    @Param("id") id: string,
    @Body() body: { content: string },
    @CurrentUser() user: any,
  ) {
    return this.tasksService.addComment(id, user.userId, undefined, body.content);
  }

  @Delete(":id")
  @RequirePermissions(["task.update"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.tasksService.delete(id);
  }
}
