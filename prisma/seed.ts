import { PrismaClient } from "@prisma/client";
import { generateId } from "../src/common/util/id";

const prisma = new PrismaClient();

const PERMISSIONS = [
  // Organization
  { code: "organization.read", resource: "organization", action: "read", description: "View organization overview" },
  { code: "organization.manage", resource: "organization", action: "manage", description: "Manage organization settings" },
  // Departments
  { code: "department.read", resource: "department", action: "read", description: "View departments" },
  { code: "department.manage", resource: "department", action: "manage", description: "Manage departments" },
  // Users / Roles / Permissions
  { code: "user.read", resource: "user", action: "read", description: "View users" },
  { code: "user.manage", resource: "user", action: "manage", description: "Manage users and roles" },
  { code: "role.read", resource: "role", action: "read", description: "View roles" },
  { code: "role.manage", resource: "role", action: "manage", description: "Manage roles" },
  { code: "permission.read", resource: "permission", action: "read", description: "View permissions" },
  { code: "permission.manage", resource: "permission", action: "manage", description: "Manage permissions" },
  // Agents
  { code: "agent.read", resource: "agent", action: "read", description: "View AI agents" },
  { code: "agent.manage", resource: "agent", action: "manage", description: "Manage AI agents" },
  // Tasks
  { code: "task.read", resource: "task", action: "read", description: "View tasks" },
  { code: "task.create", resource: "task", action: "create", description: "Create tasks" },
  { code: "task.assign", resource: "task", action: "assign", description: "Assign tasks" },
  { code: "task.update", resource: "task", action: "update", description: "Update tasks" },
  { code: "task.complete", resource: "task", action: "complete", description: "Complete tasks" },
  // Documents
  { code: "document.read", resource: "document", action: "read", description: "View documents" },
  { code: "document.create", resource: "document", action: "create", description: "Create documents" },
  { code: "document.update", resource: "document", action: "update", description: "Update documents" },
  { code: "document.export", resource: "document", action: "export", description: "Export documents" },
  // Dossiers
  { code: "dossier.read", resource: "dossier", action: "read", description: "View dossiers" },
  { code: "dossier.create", resource: "dossier", action: "create", description: "Create dossiers" },
  { code: "dossier.update", resource: "dossier", action: "update", description: "Update dossiers" },
  { code: "dossier.export", resource: "dossier", action: "export", description: "Export dossiers" },
  { code: "reconciliation.create", resource: "reconciliation", action: "create", description: "Create reconciliation jobs" },
  { code: "reconciliation.review", resource: "reconciliation", action: "review", description: "Review reconciliation results" },
  // Correspondence
  { code: "correspondence.read", resource: "correspondence", action: "read", description: "View correspondence" },
  { code: "correspondence.create", resource: "correspondence", action: "create", description: "Create correspondence" },
  { code: "correspondence.update", resource: "correspondence", action: "update", description: "Update correspondence" },
  // Calendar
  { code: "calendar.manage", resource: "calendar", action: "manage", description: "Manage calendar" },
  // Reports
  { code: "report.create", resource: "report", action: "create", description: "Create reports" },
  // Approvals
  { code: "approval.submit", resource: "approval", action: "submit", description: "Submit approval requests" },
  { code: "approval.review", resource: "approval", action: "review", description: "Review approval requests" },
  // System / Audit
  { code: "system.configure", resource: "system", action: "configure", description: "Configure system" },
  { code: "audit.read", resource: "audit", action: "read", description: "View audit logs" },
];

async function main() {
  console.log("🌱 Seeding database...");

  // --- Permissions ---
  const permissionMap = new Map<string, any>();
  for (const p of PERMISSIONS) {
    const perm = await prisma.permission.upsert({
      where: { code: p.code },
      update: { resource: p.resource, action: p.action, description: p.description },
      create: { id: generateId(), ...p },
    });
    permissionMap.set(p.code, perm);
  }
  console.log(`  permissions: ${PERMISSIONS.length}`);

  // --- Roles ---
  const roleDefinitions = [
    {
      code: "CEO",
      name: "Giám đốc",
      description: "Cao nhất tổ chức, phê duyệt cuối cùng.",
      isSystemRole: true,
      permissions: [...PERMISSIONS.map((p) => p.code)],
    },
    {
      code: "ChiefOfStaff",
      name: "AI Chánh văn phòng",
      description: "Điều phối trung tâm, hỗ trợ Giám đốc.",
      isSystemRole: true,
      permissions: [
        "organization.read", "department.read", "task.create", "task.assign", "task.update",
        "document.read", "document.create", "document.update", "dossier.read",
        "correspondence.read", "calendar.manage", "report.create",
        "approval.submit", "approval.review", "agent.read", "audit.read",
      ],
    },
    {
      code: "DepartmentManager",
      name: "Trưởng ban",
      description: "Quản lý đơn vị, giao việc, xem xét thành quả đơn vị.",
      isSystemRole: true,
      permissions: [
        "department.read", "task.create", "task.assign", "task.update", "task.complete",
        "document.read", "document.create", "document.update", "dossier.read",
        "correspondence.read", "calendar.manage", "report.create",
        "approval.submit", "agent.read",
      ],
    },
    {
      code: "DepartmentSpecialist",
      name: "Chuyên viên",
      description: "Thực hiện nhiệm vụ được giao, tạo dự thảo, cập nhật tiến độ.",
      isSystemRole: true,
      permissions: [
        "task.update", "task.complete", "document.read", "document.create",
        "dossier.read", "correspondence.read", "calendar.manage",
      ],
    },
    {
      code: "SystemAdministrator",
      name: "Quản trị hệ thống",
      description: "Bảo trì hạ tầng, cài đặt kỹ thuật, sao lưu.",
      isSystemRole: true,
      permissions: ["system.configure", "audit.read", "user.read", "agent.read", "department.read"],
    },
    {
      code: "Auditor",
      name: "Giám sát / Chỉ đọc",
      description: "Xem bản ghi được phép, không sửa đổi.",
      isSystemRole: true,
      permissions: ["organization.read", "department.read", "task.read", "document.read", "audit.read"],
    },
  ];

  const roleMap = new Map<string, any>();
  for (const def of roleDefinitions) {
    const role = await prisma.role.upsert({
      where: { code: def.code },
      update: { name: def.name, description: def.description, isSystemRole: def.isSystemRole },
      create: {
        id: generateId(),
        name: def.name,
        code: def.code,
        description: def.description,
        isSystemRole: def.isSystemRole,
      },
    });
    // grant permissions
    const permIds = def.permissions.map((c) => permissionMap.get(c).id);
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } });
    for (const pid of permIds) {
      await prisma.rolePermission.create({ data: { id: generateId(), roleId: role.id, permissionId: pid } });
    }
    roleMap.set(def.code, role);
  }
  console.log(`  roles: ${roleDefinitions.length}`);

  // --- Departments ---
  const deptDefinitions = [
    { code: "DOAN", name: "Ban Công tác Đoàn", description: "Quản lý công tác Đoàn, hoạt động thanh niên." },
    { code: "TUYEN_TRUYEN", name: "Ban Công tác Tuyên truyền", description: "Quản lý thông tin công chúng, tài liệu truyền thông." },
    { code: "HO_SO_DOI_TUONG", name: "Ban Hồ sơ đối tượng", description: "Quản lý hồ sơ cá nhân được ủy quyền, đối chiếu bảng tính." },
    { code: "HANH_CHINH", name: "Ban Công tác Quản lý hành chính", description: "Quản lý công văn đến/đi, lịch làm việc, báo cáo." },
  ];

  const deptMap = new Map<string, any>();
  for (const d of deptDefinitions) {
    const dept = await prisma.department.upsert({
      where: { code: d.code },
      update: { name: d.name, description: d.description },
      create: { id: generateId(), code: d.code, name: d.name, description: d.description },
    });
    deptMap.set(d.code, dept);
  }
  console.log(`  departments: ${deptDefinitions.length}`);

  // --- Agents ---
  const agentDefinitions = [
    { agentCode: "chief_of_staff", displayName: "AI Chánh văn phòng", roleTitle: "Điều phối trung tâm", departmentCode: null as string | null },
    { agentCode: "doan_manager", displayName: "Trưởng ban Công tác Đoàn", roleTitle: "Trưởng ban", departmentCode: "DOAN" },
    { agentCode: "doan_specialist", displayName: "Chuyên viên Công tác Đoàn", roleTitle: "Chuyên viên", departmentCode: "DOAN" },
    { agentCode: "tuyentruyen_manager", displayName: "Trưởng ban Tuyên truyền", roleTitle: "Trưởng ban", departmentCode: "TUYEN_TRUYEN" },
    { agentCode: "tuyentruyen_specialist", displayName: "Chuyên viên Tuyên truyền", roleTitle: "Chuyên viên", departmentCode: "TUYEN_TRUYEN" },
    { agentCode: "hoso_manager", displayName: "Trưởng ban Hồ sơ đối tượng", roleTitle: "Trưởng ban", departmentCode: "HO_SO_DOI_TUONG" },
    { agentCode: "hoso_specialist", displayName: "Chuyên viên Hồ sơ đối tượng", roleTitle: "Chuyên viên", departmentCode: "HO_SO_DOI_TUONG" },
    { agentCode: "hanhchinh_manager", displayName: "Trưởng ban Quản lý hành chính", roleTitle: "Trưởng ban", departmentCode: "HANH_CHINH" },
    { agentCode: "hanhchinh_specialist", displayName: "Chuyên viên Quản lý hành chính", roleTitle: "Chuyên viên", departmentCode: "HANH_CHINH" },
  ];

  const systemPromptBase = (displayName: string, roleTitle: string, dept: string | null) =>
    `Bạn là ${displayName}, ${roleTitle}${
      dept ? ` thuộc ${dept}` : ""
    }. Hãy làm việc theo vai trò, quyền hạn và quy trình duyệt của tổ chức.`;

  for (const a of agentDefinitions) {
    const dept = a.departmentCode ? deptMap.get(a.departmentCode) : null;
    const existing = await prisma.agent.findUnique({ where: { agentCode: a.agentCode } });
    if (existing) {
      await prisma.agent.update({
        where: { id: existing.id },
        data: {
          displayName: a.displayName,
          roleTitle: a.roleTitle,
          departmentId: dept?.id,
          systemPrompt: systemPromptBase(a.displayName, a.roleTitle, a.departmentCode),
          status: "Idle",
          isEnabled: true,
        },
      });
    } else {
      await prisma.agent.create({
        data: {
          id: generateId(),
          agentCode: a.agentCode,
          displayName: a.displayName,
          roleTitle: a.roleTitle,
          departmentId: dept?.id,
          systemPrompt: systemPromptBase(a.displayName, a.roleTitle, a.departmentCode),
          status: "Idle",
          isEnabled: true,
        },
      });
    }
  }
  console.log(`  agents: ${agentDefinitions.length}`);

  console.log("✅ Seed complete.");
}

main()
  .catch((e) => {
    console.error("❌ Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
