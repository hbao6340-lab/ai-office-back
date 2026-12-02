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
import { DepartmentsService } from "./departments.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { RoleCode } from "../common/types";

@Controller("departments")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DepartmentsController {
  constructor(private departmentsService: DepartmentsService) {}

  @Get()
  @RequirePermissions(["department.read"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async list() {
    return this.departmentsService.findAll();
  }

  @Get(":id")
  @RequirePermissions(["department.read"], ["CEO", "SystemAdministrator", "ChiefOfStaff"])
  async get(@Param("id") id: string) {
    return this.departmentsService.findById(id);
  }

  @Post()
  @RequirePermissions(["department.manage"], ["CEO", "SystemAdministrator"])
  async create(@Body() body: any) {
    return this.departmentsService.create(body);
  }

  @Patch(":id")
  @RequirePermissions(["department.manage"], ["CEO", "SystemAdministrator"])
  async update(@Param("id") id: string, @Body() body: any) {
    return this.departmentsService.update(id, body);
  }

  @Delete(":id")
  @RequirePermissions(["department.manage"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.departmentsService.delete(id);
  }
}
