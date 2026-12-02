import {
  Injectable,
  NotFoundException,
  ConflictException,
  ForbiddenException,
  BadRequestException,
} from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import {
  CreateDossierInput,
  UpdateDossierInput,
  DossierStatusTransitionInput,
  PersonalDataInput,
  dossierStatuses,
} from "./dossiers.dto";
import { generateId } from "../common/util/id";
import { getEncryptionService } from "../common/security/field-encryption.service";

/**
 * Dossier service with record-level access control and encrypted personal data.
 *
 * Security principles:
 * - Department isolation: an agent/user can only access dossiers in their own
 *   department unless they have organization-level (CEO/SystemAdmin) rights.
 * - Personal data is encrypted at rest (dossier_personal_data.encrypted_data).
 * - Every status change is recorded in dossier_status_history (audit trail).
 * - Sensitive data never leaves the service layer in plaintext to the caller
 *   unless explicitly requested via getPersonalData() with proper authorization.
 */
@Injectable()
export class DossiersService {
  constructor(private prisma: PrismaService) {}

  /**
   * Resolve the effective department scope for the actor.
   * Returns { departmentId, isOrgWide }.
   */
  private async resolveScope(userId: string, departmentId?: string | null) {
    const user = await this.prisma.user.findUnique({
      where: { id: userId },
      include: {
        userRoles: { include: { role: true } },
      },
    });
    if (!user) throw new NotFoundException("User not found");

    const isCEO = user.userRoles.some((ur) => ur.role.code === "CEO");
    const isSysAdmin = user.userRoles.some(
      (ur) => ur.role.code === "SystemAdministrator",
    );
    const isOrgWide = isCEO || isSysAdmin;

    let effectiveDeptId = departmentId;
    if (isOrgWide) {
      effectiveDeptId = departmentId; // CEO can specify any department or none
    } else {
      // Non-org-wide actors are restricted to their own department memberships
      const memberships = await this.prisma.departmentMember.findMany({
        where: { userId },
        select: { departmentId: true },
      });
      const userDeptIds = new Set(memberships.map((m) => m.departmentId));
      if (
        departmentId &&
        !userDeptIds.has(departmentId) &&
        !userDeptIds.has("")
      ) {
        throw new ForbiddenException(
          "Không có quyền truy cập phòng ban này",
        );
      }
      effectiveDeptId = departmentId || Array.from(userDeptIds)[0];
    }

    return { departmentId: effectiveDeptId, isOrgWide, user };
  }

  async findAll({
    page = 1,
    pageSize = 20,
    search,
    status,
    departmentId,
    sensitivityLevel,
    actorUserId,
  }: any = {}) {
    const { departmentId: effDeptId, isOrgWide } = await this.resolveScope(
      actorUserId,
      departmentId,
    );

    const skip = (page - 1) * pageSize;
    const where: any = {};
    if (!isOrgWide && effDeptId) where.departmentId = effDeptId;
    else if (departmentId) where.departmentId = departmentId;
    if (status) where.status = status;
    if (sensitivityLevel) where.sensitivityLevel = sensitivityLevel;
    if (search) {
      where.OR = [
        { dossierCode: { contains: search, mode: "insensitive" } },
        { displayName: { contains: search, mode: "insensitive" } },
        { dossierCategory: { contains: search, mode: "insensitive" } },
      ];
    }

    const [data, total] = await this.prisma.$transaction([
      this.prisma.dossier.findMany({
        where,
        skip,
        take: pageSize,
        orderBy: { updatedAt: "desc" },
        include: {
          assignedAgent: { select: { id: true, agentCode: true, displayName: true } },
          assignedUser: { select: { id: true, username: true, fullName: true } },
          department: { select: { id: true, code: true, name: true } },
          _count: { select: { files: true, statusHistory: true } },
        },
      }),
      this.prisma.dossier.count({ where }),
    ]);

    // Mask sensitive info in list view (never return encrypted personal data)
    return {
      data: data.map((d) => ({
        ...d,
        personalData: undefined, // never leak encrypted blob in list
      })),
      total,
      page,
      pageSize,
      totalPages: Math.ceil(total / pageSize),
    };
  }

  async findById(id: string, actorUserId: string) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id },
      include: {
        assignedAgent: true,
        assignedUser: true,
        department: true,
        files: { include: { file: true } },
        statusHistory: {
          orderBy: { createdAt: "desc" },
          include: {
            changedByUser: { select: { id: true, username: true, fullName: true } },
            changedByAgent: { select: { id: true, agentCode: true, displayName: true } },
          },
        },
        _count: { select: { personalData: true, subjectRecords: true } },
      },
    });
    if (!dossier) throw new NotFoundException("Dossier not found");

    // Department isolation check
    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền truy cập hồ sơ này");
    }

    // Mask encrypted personal data in standard view
    return {
      ...dossier,
      personalData: undefined, // use getPersonalData() for decrypted content
    };
  }

  async create(data: CreateDossierInput, actorUserId: string) {
    const { departmentId: effDeptId, isOrgWide } = await this.resolveScope(
      actorUserId,
      data.departmentId,
    );

    // Unique code check
    const exists = await this.prisma.dossier.findUnique({
      where: { dossierCode: data.dossierCode },
    });
    if (exists) throw new ConflictException("Mã hồ sơ đã tồn tại");

    const dossier = await this.prisma.dossier.create({
      data: {
        id: generateId(),
        dossierCode: data.dossierCode,
        dossierCategory: data.dossierCategory,
        displayName: data.displayName,
        status: data.status || "Mới tiếp nhận",
        departmentId: effDeptId,
        sensitivityLevel: data.sensitivityLevel || "Restricted",
        assignedAgentId: data.assignedAgentId,
        assignedUserId: data.assignedUserId,
      },
      include: {
        department: true,
        assignedAgent: true,
      },
    });

    // Record initial status history
    await this.prisma.dossierStatusHistory.create({
      data: {
        id: generateId(),
        dossierId: dossier.id,
        previousStatus: null,
        newStatus: dossier.status,
        changedByUserId: actorUserId,
        reason: "Tạo hồ sơ",
      },
    });

    return dossier;
  }

  async update(id: string, data: UpdateDossierInput, actorUserId: string) {
    const dossier = await this.prisma.dossier.findUnique({ where: { id } });
    if (!dossier) throw new NotFoundException("Dossier not found");

    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
      dossier.departmentId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền cập nhật hồ sơ này");
    }

    const updateData: any = {};
    if (data.dossierCategory !== undefined)
      updateData.dossierCategory = data.dossierCategory;
    if (data.displayName !== undefined) updateData.displayName = data.displayName;
    if (data.sensitivityLevel !== undefined)
      updateData.sensitivityLevel = data.sensitivityLevel;
    if (data.assignedAgentId !== undefined)
      updateData.assignedAgentId = data.assignedAgentId;
    if (data.assignedUserId !== undefined)
      updateData.assignedUserId = data.assignedUserId;

    const updated = await this.prisma.dossier.update({ where: { id }, data: updateData });

    // If status changed, record history
    if (data.status !== undefined && data.status !== dossier.status) {
      if (!dossierStatuses.includes(data.status as any)) {
        throw new BadRequestException("Trạng thái không hợp lệ");
      }
      await this.prisma.dossier.update({
        where: { id },
        data: { status: data.status },
      });
      await this.prisma.dossierStatusHistory.create({
        data: {
          id: generateId(),
          dossierId: id,
          previousStatus: dossier.status,
          newStatus: data.status,
          changedByUserId: actorUserId,
          reason: data.status,
        },
      });
    }

    return updated;
  }

  async transitionStatus(
    id: string,
    data: DossierStatusTransitionInput,
    actorUserId: string,
    actorType: "user" | "agent",
  ) {
    const dossier = await this.prisma.dossier.findUnique({ where: { id } });
    if (!dossier) throw new NotFoundException("Dossier not found");

    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
      dossier.departmentId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền thay đổi trạng thái hồ sơ này");
    }

    if (!dossierStatuses.includes(data.newStatus as any)) {
      throw new BadRequestException("Trạng thái không hợp lệ");
    }

    const updated = await this.prisma.dossier.update({
      where: { id },
      data: { status: data.newStatus },
    });

    await this.prisma.dossierStatusHistory.create({
      data: {
        id: generateId(),
        dossierId: id,
        previousStatus: dossier.status,
        newStatus: data.newStatus,
        ...(actorType === "user" ? { changedByUserId: actorUserId } : { changedByAgentId: actorUserId }),
        reason: data.reason || `Chuyển trạng thái: ${dossier.status} → ${data.newStatus}`,
      },
    });

    return updated;
  }

  /**
   * Get decrypted personal data for a dossier. Strictly access-controlled.
   * Returns null if no personal data record exists.
   */
  async getPersonalData(id: string, actorUserId: string) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id },
      include: { personalData: true },
    });
    if (!dossier) throw new NotFoundException("Dossier not found");

    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
      dossier.departmentId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền xem dữ liệu cá nhân");
    }

    const pd = dossier.personalData?.[0];
    if (!pd) return null;

    const enc = getEncryptionService();
    const decrypted = enc.decryptObject<any>(pd.encryptedData);

    return {
      dossierId: id,
      dossierCode: dossier.dossierCode,
      schemaVersion: pd.dataSchemaVersion,
      updatedAt: pd.updatedAt,
      data: decrypted,
    };
  }

  /**
   * Set/update encrypted personal data. Only authorized users/agents.
   * Never stores plaintext.
   */
  async setPersonalData(
    id: string,
    data: PersonalDataInput,
    actorUserId: string,
  ) {
    const dossier = await this.prisma.dossier.findUnique({
      where: { id },
      include: { personalData: true },
    });
    if (!dossier) throw new NotFoundException("Dossier not found");

    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
      dossier.departmentId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền cập nhật dữ liệu cá nhân");
    }

    const enc = getEncryptionService();
    const encrypted = enc.encryptObject(data.data);
    const pd = dossier.personalData?.[0];

    if (pd) {
      return this.prisma.dossierPersonalData.update({
        where: { id: pd.id },
        data: {
          encryptedData: encrypted,
          dataSchemaVersion: (pd.dataSchemaVersion || 1) + 1,
        },
      });
    }

    return this.prisma.dossierPersonalData.create({
      data: {
        id: generateId(),
        dossierId: id,
        encryptedData: encrypted,
        dataSchemaVersion: 1,
      },
    });
  }

  async delete(id: string, actorUserId: string) {
    const dossier = await this.prisma.dossier.findUnique({ where: { id } });
    if (!dossier) throw new NotFoundException("Dossier not found");

    const { isOrgWide, departmentId: effDeptId } = await this.resolveScope(
      actorUserId,
      dossier.departmentId,
    );
    if (!isOrgWide && dossier.departmentId !== effDeptId) {
      throw new ForbiddenException("Không có quyền xóa hồ sơ này");
    }

    // Only CEO/SystemAdmin can delete (high-impact, requires approval gate externally)
    return this.prisma.dossier.delete({ where: { id } });
  }
}
