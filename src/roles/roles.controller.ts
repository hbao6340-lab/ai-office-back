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
import { RolesService } from "./roles.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { RoleCode } from "../common/types";

@Controller("roles")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class RolesController {
  constructor(private rolesService: RolesService) {}

  @Get()
  @RequirePermissions(["role.read"], ["CEO", "SystemAdministrator"])
  async list() {
    return this.rolesService.findAll();
  }

  @Get(":id")
  @RequirePermissions(["role.read"], ["CEO", "SystemAdministrator"])
  async get(@Param("id") id: string) {
    return this.rolesService.findById(id);
  }

  @Post()
  @RequirePermissions(["role.manage"], ["CEO", "SystemAdministrator"])
  async create(@Body() body: any) {
    return this.rolesService.create(body);
  }

  @Patch(":id")
  @RequirePermissions(["role.manage"], ["CEO", "SystemAdministrator"])
  async update(@Param("id") id: string, @Body() body: any) {
    return this.rolesService.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions(["role.manage"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.rolesService.delete(id);
  }

  @Post(":id/permissions")
  @RequirePermissions(["role.manage"], ["CEO", "SystemAdministrator"])
  async grant(@Param("id") id: string, @Body() body: { permissionCode: string }) {
    return this.rolesService.grantPermission(id, body.permissionCode);
  }

  @Delete(":id/permissions/:permissionId")
  @RequirePermissions(["role.manage"], ["CEO", "SystemAdministrator"])
  async revoke(@Param("id") id: string, @Param("permissionId") permissionId: string) {
    return this.rolesService.revokePermission(id, permissionId);
  }
}
