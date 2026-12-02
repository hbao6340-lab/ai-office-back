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
import { UsersService } from "./users.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { Roles } from "../common/decorators/roles.decorator";
import { RoleCode } from "../common/types";
import { CurrentUser } from "../common/decorators/current-user.decorator";

@Controller("users")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class UsersController {
  constructor(private usersService: UsersService) {}

  @Get()
  @RequirePermissions(["user.read"], ["CEO", "SystemAdministrator"])
  async list(@Query() query: any) {
    return this.usersService.findAll(query);
  }

  @Get(":id")
  @RequirePermissions(["user.read"], ["CEO", "SystemAdministrator"])
  async get(@Param("id") id: string) {
    return this.usersService.findById(id);
  }

  @Patch(":id")
  @RequirePermissions(["user.update"], ["CEO", "SystemAdministrator"])
  async update(@Param("id") id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.usersService.update(id, body);
  }

  @Post(":id/roles")
  @RequirePermissions(["user.manage"], ["CEO", "SystemAdministrator"])
  async assignRole(
    @Param("id") id: string,
    @Body() body: { roleCode: RoleCode; departmentId?: string },
  ) {
    return this.usersService.assignRole(id, body.roleCode, body.departmentId);
  }

  @Delete(":id/roles/:roleId")
  @RequirePermissions(["user.manage"], ["CEO", "SystemAdministrator"])
  async removeRole(
    @Param("id") id: string,
    @Param("roleId") roleId: string,
    @Query("departmentId") departmentId?: string,
  ) {
    return this.usersService.removeRole(id, roleId, departmentId);
  }

  @Delete(":id")
  @RequirePermissions(["user.manage"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string, @CurrentUser() user: any) {
    if (id === user.userId) {
      throw new Error("Cannot delete your own account");
    }
    return this.usersService.delete(id);
  }
}
