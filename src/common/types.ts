export type RoleCode = "CEO" | "ChiefOfStaff" | "DepartmentManager" | "DepartmentSpecialist" | "SystemAdministrator" | "Auditor";

export type DepartmentCode = "DOAN" | "TUYEN_TRUYEN" | "HO_SO_DOI_TUONG" | "HANH_CHINH";

export type AgentStatus =
  | "Idle" | "Working" | "WaitingForInput" | "WaitingForAnotherAgent"
  | "WaitingForCEOApproval" | "Reviewing" | "Completed" | "Failed" | "Paused";

export type TaskStatus =
  | "Draft" | "PendingAssignment" | "Assigned" | "Accepted" | "InProgress"
  | "WaitingForInformation" | "WaitingForAnotherDepartment" | "WaitingForReview"
  | "WaitingForCEOApproval" | "RevisionRequested" | "Approved" | "Completed"
  | "Rejected" | "Cancelled" | "Failed";

export type ApprovalStatus = "Pending" | "Approved" | "Rejected" | "RevisionRequested";

export type SensitivityLevel = "Public" | "Internal" | "Confidential" | "Restricted";
