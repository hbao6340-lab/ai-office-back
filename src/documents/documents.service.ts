import { Injectable, NotFoundException, BadRequestException } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import * as fs from "fs";
import * as path from "path";
import * as crypto from "crypto";
import { generateId } from "../common/util/id";
import { configService } from "../config/config.service";

const STORAGE_DIR = path.resolve(process.cwd(), "uploads");

@Injectable()
export class DocumentsService {
  constructor(private prisma: PrismaService) {
    if (!fs.existsSync(STORAGE_DIR)) fs.mkdirSync(STORAGE_DIR, { recursive: true });
  }

  private storedNameFor(originalName: string) {
    return `${Date.now()}-${crypto.randomBytes(8).toString("hex")}-${originalName.replace(/\s+/g, "_")}`;
  }

  async upload(file: Express.Multer.File, uploadedByUserId?: string, uploadedByAgentId?: string, departmentId?: string, sensitivityLevel = "Internal") {
    if (!file) throw new BadRequestException("No file provided");
    const storedName = this.storedNameFor(file.originalname);
    const storagePath = path.join(STORAGE_DIR, storedName);
    fs.writeFileSync(storagePath, file.buffer);
    const stat = fs.statSync(storagePath);
    const checksum = crypto.createHash("sha256").update(fs.readFileSync(storagePath)).digest("hex");

    const fileRecord = await this.prisma.file.create({
      data: {
        id: generateId(),
        originalName: file.originalname,
        storedName,
        storageKey: storagePath,
        mimeType: file.mimetype,
        fileSize: stat.size,
        checksum,
        uploadedByUserId,
        uploadedByAgentId,
        departmentId,
        sensitivityLevel: sensitivityLevel as any,
      },
    });

    await this.prisma.documentProcessingJob.create({
      data: {
        id: generateId(),
        fileId: fileRecord.id,
        processingType: "extract_text",
        status: "pending",
      },
    });

    return fileRecord;
  }

  async findAll({ page = 1, pageSize = 20, search, departmentId }: any = {}) {
    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (search) where.originalName = { contains: search, mode: "insensitive" };
    if (departmentId) where.departmentId = departmentId;

    const [data, total] = await this.prisma.$transaction([
      this.prisma.file.findMany({ where, skip, take: pageSize, orderBy: { createdAt: "desc" } }),
      this.prisma.file.count({ where }),
    ]);
    return { data, total, page, pageSize, totalPages: Math.ceil(total / pageSize) };
  }

  async findById(id: string) {
    const f = await this.prisma.file.findUnique({ where: { id } });
    if (!f) throw new NotFoundException("File not found");
    return f;
  }

  async download(id: string) {
    const f = await this.prisma.file.findUnique({ where: { id } });
    if (!f) throw new NotFoundException("File not found");
    if (!fs.existsSync(f.storageKey)) throw new NotFoundException("Stored file missing");
    return { path: f.storageKey, filename: f.originalName, mimeType: f.mimeType, size: f.fileSize };
  }

  async delete(id: string) {
    const f = await this.prisma.file.findUnique({ where: { id } });
    if (!f) throw new NotFoundException("File not found");
    try { if (fs.existsSync(f.storageKey)) fs.unlinkSync(f.storageKey); } catch {}
    return this.prisma.file.delete({ where: { id } });
  }
}
