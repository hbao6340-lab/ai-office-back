import {
  Controller,
  Get,
  Post,
  Patch,
  Delete,
  Body,
  Param,
  UseGuards,
} from "@nestjs/common";
import { PermissionsService } from "./permissions.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { RoleCode } from "../common/types";

@Controller("permissions")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class PermissionsController {
  constructor(private permissionsService: PermissionsService) {}

  @Get()
  @RequirePermissions(["permission.read"], ["CEO", "SystemAdministrator"])
  async list() {
    return this.permissionsService.findAll();
  }

  @Get(":id")
  @RequirePermissions(["permission.read"], ["CEO", "SystemAdministrator"])
  async get(@Param("id") id: string) {
    return this.permissionsService.findById(id);
  }

  @Post()
  @RequirePermissions(["permission.manage"], ["CEO", "SystemAdministrator"])
  async create(@Body() body: any) {
    return this.permissionsService.create(body);
  }

  @Patch(":id")
  @RequirePermissions(["permission.manage"], ["CEO", "SystemAdministrator"])
  async update(@Param("id") id: string, @Body() body: any) {
    return this.permissionsService.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions(["permission.manage"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.permissionsService.delete(id);
  }
}
