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
import { ApprovalsService } from "./approvals.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RoleCode } from "../common/types";

@Controller("approvals")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ApprovalsController {
  constructor(private approvalsService: ApprovalsService) {}

  @Get()
  @RequirePermissions(["approval.review"], ["CEO", "ChiefOfStaff", "DepartmentManager", "SystemAdministrator", "Auditor"])
  async list(@Query() query: any) {
    return this.approvalsService.findAll(query);
  }

  @Get(":id")
  @RequirePermissions(["approval.review"], ["CEO", "ChiefOfStaff", "DepartmentManager", "SystemAdministrator", "Auditor"])
  async get(@Param("id") id: string) {
    return this.approvalsService.findById(id);
  }

  @Post()
  @RequirePermissions(["approval.submit"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist"])
  async create(@Body() body: any) {
    return this.approvalsService.create(body);
  }

  @Post(":id/approve")
  @RequirePermissions(["approval.review"], ["CEO", "SystemAdministrator"])
  async approve(@Param("id") id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.approvalsService.decide(id, user.userId, "Approved", body.comments, body.approvedPayloadHash);
  }

  @Post(":id/reject")
  @RequirePermissions(["approval.review"], ["CEO", "SystemAdministrator"])
  async reject(@Param("id") id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.approvalsService.decide(id, user.userId, "Rejected", body.comments);
  }

  @Post(":id/request-revision")
  @RequirePermissions(["approval.review"], ["CEO", "SystemAdministrator"])
  async requestRevision(@Param("id") id: string, @Body() body: any, @CurrentUser() user: any) {
    return this.approvalsService.decide(id, user.userId, "RevisionRequested", body.comments);
  }

  @Delete(":id")
  @RequirePermissions(["approval.review"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.approvalsService.delete(id);
  }
}
