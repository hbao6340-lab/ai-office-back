import { z } from "zod";

export const dossierStatuses = [
  "Mới tiếp nhận",
  "Đang xử lý",
  "Chờ bổ sung",
  "Chờ kiểm tra",
  "Chờ phê duyệt",
  "Đã hoàn thành",
  "Tạm dừng",
  "Không tiếp tục xử lý",
] as const;

export type DossierStatus = (typeof dossierStatuses)[number];

export const createDossierSchema = z.object({
  dossierCode: z.string().min(1, "Mã hồ sơ bắt buộc"),
  dossierCategory: z.string().min(1, "Danh mục bắt buộc"),
  displayName: z.string().min(1, "Tên hiển thị bắt buộc"),
  status: z.enum(dossierStatuses).default("Mới tiếp nhận"),
  assignedAgentId: z.string().optional(),
  assignedUserId: z.string().optional(),
  departmentId: z.string().optional(),
  sensitivityLevel: z.enum(["Public", "Internal", "Confidential", "Restricted"]).default("Restricted"),
});

export type CreateDossierInput = z.infer<typeof createDossierSchema>;

export const updateDossierSchema = z.object({
  dossierCategory: z.string().optional(),
  displayName: z.string().optional(),
  status: z.enum(dossierStatuses).optional(),
  assignedAgentId: z.string().optional().nullable(),
  assignedUserId: z.string().optional().nullable(),
  departmentId: z.string().optional().nullable(),
  sensitivityLevel: z.enum(["Public", "Internal", "Confidential", "Restricted"]).optional(),
});

export type UpdateDossierInput = z.infer<typeof updateDossierSchema>;

export const dossierStatusTransitionSchema = z.object({
  newStatus: z.enum(dossierStatuses),
  reason: z.string().optional(),
});

export type DossierStatusTransitionInput = z.infer<typeof dossierStatusTransitionSchema>;

export const personalDataSchema = z.object({
  data: z.record(z.string(), z.unknown()),
});

export type PersonalDataInput = z.infer<typeof personalDataSchema>;
