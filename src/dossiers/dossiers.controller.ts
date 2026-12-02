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
  BadRequestException,
} from "@nestjs/common";
import { DossiersService } from "./dossiers.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { CurrentUser } from "../common/decorators/current-user.decorator";
import {
  createDossierSchema,
  updateDossierSchema,
  dossierStatusTransitionSchema,
  personalDataSchema,
} from "./dossiers.dto";
import { RoleCode } from "../common/types";

/**
 * Safely parse a Zod schema, throwing a 400 BadRequestException on failure
 * instead of letting ZodError bubble up as a 500.
 */
function zodParse(schema: any, data: any) {
  const result = schema.safeParse(data);
  if (!result.success) {
    throw new BadRequestException(result.error.flatten().fieldErrors);
  }
  return result.data;
}

@Controller("dossiers")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DossiersController {
  constructor(private dossiersService: DossiersService) {}

  @Get()
  @RequirePermissions(["dossier.read"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
    "Auditor",
  ])
  async list(
    @Query() query: any,
    @CurrentUser() user: any,
  ) {
    return this.dossiersService.findAll({
      ...query,
      actorUserId: user.userId,
    });
  }

  @Get(":id")
  @RequirePermissions(["dossier.read"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
    "Auditor",
  ])
  async get(@Param("id") id: string, @CurrentUser() user: any) {
    return this.dossiersService.findById(id, user.userId);
  }

  @Get(":id/personal-data")
  @RequirePermissions(["dossier.read"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
    "SystemAdministrator",
  ])
  async personalData(@Param("id") id: string, @CurrentUser() user: any) {
    return this.dossiersService.getPersonalData(id, user.userId);
  }

  @Post()
  @RequirePermissions(["dossier.create"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
  ])
  async create(@Body() body: any, @CurrentUser() user: any) {
    const parsed = zodParse(createDossierSchema, body);
    return this.dossiersService.create(parsed, user.userId);
  }

  @Patch(":id")
  @RequirePermissions(["dossier.update"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
  ])
  async update(@Param("id") id: string, @Body() body: any, @CurrentUser() user: any) {
    const parsed = zodParse(updateDossierSchema, body);
    return this.dossiersService.update(id, parsed, user.userId);
  }

  @Post(":id/status")
  @RequirePermissions(["dossier.update"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
  ])
  async transitionStatus(
    @Param("id") id: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    const parsed = zodParse(dossierStatusTransitionSchema, body);
    // Determine actor type from authenticated context (user vs agent)
    const actorType = user.role?.includes("AI") ? "agent" : "user";
    return this.dossiersService.transitionStatus(
      id,
      parsed,
      user.userId,
      actorType as any,
    );
  }

  @Post(":id/personal-data")
  @RequirePermissions(["dossier.update"], [
    "CEO",
    "ChiefOfStaff",
    "DepartmentManager",
    "DepartmentSpecialist",
  ])
  async setPersonalData(
    @Param("id") id: string,
    @Body() body: any,
    @CurrentUser() user: any,
  ) {
    const parsed = zodParse(personalDataSchema, body);
    return this.dossiersService.setPersonalData(id, parsed, user.userId);
  }

  @Delete(":id")
  @RequirePermissions(["dossier.update"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string, @CurrentUser() user: any) {
    return this.dossiersService.delete(id, user.userId);
  }
}
