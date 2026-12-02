import {
  Controller,
  Post,
  Get,
  Param,
  Query,
  UseGuards,
  UploadedFile,
  UseInterceptors,
  Res,
  BadRequestException,
  Body,
  Delete,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { diskStorage } from "multer";
import { DocumentsService } from "./documents.service";
import { JwtAuthGuard } from "../auth/guards/jwt-auth.guard";
import { PermissionsGuard } from "../common/guards/permissions.guard";
import { RequirePermissions } from "../common/decorators/require-permissions.decorator";
import { RoleCode } from "../common/types";
import { Response } from "express";
import * as fs from "fs";

@Controller("documents")
@UseGuards(JwtAuthGuard, PermissionsGuard)
export class DocumentsController {
  constructor(private documentsService: DocumentsService) {}

  @Post("upload")
  @UseInterceptors(
    FileInterceptor("file", {
      storage: diskStorage({
        destination: "./uploads",
        filename: (req, file, cb) => {
          const name = `${Date.now()}-${file.originalname.replace(/\s+/g, "_")}`;
          cb(null, name);
        },
      }),
      limits: { fileSize: 50 * 1024 * 1024 },
    }),
  )
  @RequirePermissions(["document.create"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist", "SystemAdministrator"])
  async upload(
    @UploadedFile() file: Express.Multer.File,
    @Body() body: any,
  ) {
    if (!file) throw new BadRequestException("No file");
    return this.documentsService.upload(file, body.uploadedByUserId, body.uploadedByAgentId, body.departmentId, body.sensitivityLevel);
  }

  @Get()
  @RequirePermissions(["document.read"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist", "SystemAdministrator", "Auditor"])
  async list(@Query() query: any) {
    return this.documentsService.findAll(query);
  }

  @Get(":id")
  @RequirePermissions(["document.read"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist", "SystemAdministrator", "Auditor"])
  async get(@Param("id") id: string) {
    return this.documentsService.findById(id);
  }

  @Get(":id/download")
  @RequirePermissions(["document.read"], ["CEO", "ChiefOfStaff", "DepartmentManager", "DepartmentSpecialist", "SystemAdministrator", "Auditor"])
  async download(@Param("id") id: string, @Res() res: Response) {
    const file = await this.documentsService.download(id);
    if (!fs.existsSync(file.path)) throw new BadRequestException("Stored file missing");
    res.setHeader("Content-Disposition", `attachment; filename="${encodeURIComponent(file.filename)}"`);
    res.setHeader("Content-Type", file.mimeType);
    res.setHeader("Content-Length", String(file.size));
    fs.createReadStream(file.path).pipe(res);
  }

  @Delete(":id")
  @RequirePermissions(["document.export"], ["CEO", "SystemAdministrator"])
  async remove(@Param("id") id: string) {
    return this.documentsService.delete(id);
  }
}
