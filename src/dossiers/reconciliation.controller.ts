import {
  Controller,
  Post,
  Get,
  Body,
  Param,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ReconciliationService } from "./reconciliation.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import { RoleCode } from "../common/types";

@Controller("dossiers/reconciliation")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class ReconciliationController {
  constructor(private reconciliationService: ReconciliationService) {}

  @Post("jobs")
  @RequirePermissions(["reconciliation.create"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
  ])
  async createJob(@Body() body: any, @CurrentUser() user: any) {
    return this.reconciliationService.createJob({
      title: body.title,
      primaryFileId: body.primaryFileId,
      comparisonFileId: body.comparisonFileId,
      matchingConfiguration: body.matchingConfiguration,
      createdByUserId: user.userId,
    });
  }

  @Post("jobs/:id/run")
  @RequirePermissions(["reconciliation.create"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
  ])
  async runJob(@Param("id") id: string) {
    return this.reconciliationService.runJob(id);
  }

  @Get("jobs/:id")
  @RequirePermissions(["reconciliation.create", "reconciliation.review"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
    "Auditor",
  ])
  async getJob(@Param("id") id: string) {
    return this.reconciliationService.getJob(id);
  }

  @Post("results/:id/review")
  @RequirePermissions(["reconciliation.review"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "SystemAdministrator",
  ])
  async reviewResult(
    @Param("id") id: string,
    @Body() body: { decision: "confirmed" | "rejected" },
    @CurrentUser() user: any,
  ) {
    return this.reconciliationService.reviewResult(
      id,
      body.decision,
      user.userId,
    );
  }

  @Get("jobs/:id/export")
  @RequirePermissions(["reconciliation.create", "reconciliation.review"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "SystemAdministrator",
  ])
  async exportReport(@Param("id") id: string) {
    return this.reconciliationService.exportReport(id);
  }
}
