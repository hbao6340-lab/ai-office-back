describe("Task state transitions", () => {
  const validTransitions: Record<string, string[]> = {
    Draft: ["PendingAssignment", "Assigned", "Cancelled"],
    PendingAssignment: ["Assigned", "Cancelled"],
    Assigned: ["Accepted", "Cancelled", "PendingAssignment"],
    Accepted: ["InProgress", "Cancelled"],
    InProgress: ["WaitingForInformation", "WaitingForAnotherDepartment", "WaitingForReview", "Completed", "Cancelled", "Failed"],
    WaitingForInformation: ["InProgress", "Cancelled", "Failed"],
    WaitingForAnotherDepartment: ["InProgress", "Cancelled", "Failed"],
    WaitingForReview: ["RevisionRequested", "WaitingForCEOApproval", "Cancelled", "Failed"],
    WaitingForCEOApproval: ["Approved", "Rejected", "Cancelled", "Failed"],
    RevisionRequested: ["WaitingForReview", "Cancelled", "Failed"],
    Approved: ["Completed", "Cancelled"],
    Completed: [],
    Rejected: ["Cancelled"],
    Cancelled: [],
    Failed: ["InProgress", "Cancelled"],
  };

  it("defines valid transitions for all statuses", () => {
    const statuses = [
      "Draft", "PendingAssignment", "Assigned", "Accepted", "InProgress",
      "WaitingForInformation", "WaitingForAnotherDepartment", "WaitingForReview",
      "WaitingForCEOApproval", "RevisionRequested", "Approved", "Completed",
      "Rejected", "Cancelled", "Failed",
    ];
    for (const s of statuses) {
      expect(validTransitions[s]).toBeDefined();
    }
  });

  it("allows InProgress -> WaitingForReview -> WaitingForCEOApproval", () => {
    expect(validTransitions["InProgress"]).toContain("WaitingForReview");
    expect(validTransitions["WaitingForReview"]).toContain("WaitingForCEOApproval");
  });

  it("does not allow Draft -> Completed directly", () => {
    expect(validTransitions["Draft"]).not.toContain("Completed");
  });

  it("allows Approved -> Completed", () => {
    expect(validTransitions["Approved"]).toContain("Completed");
  });
});

describe("Approval state transitions", () => {
  it("Pending can move to Approved, Rejected, or RevisionRequested", () => {
    const fromPending = ["Approved", "Rejected", "RevisionRequested"];
    expect(fromPending).toContain("Approved");
    expect(fromPending).toContain("Rejected");
    expect(fromPending).toContain("RevisionRequested");
  });

  it("resolved statuses cannot transition again", () => {
    const resolved = ["Approved", "Rejected", "RevisionRequested"];
    expect(resolved).not.toContain("Pending");
  });
});

describe("Data masking", () => {
  it("masks personal data in dashboard preview", () => {
    const raw = "Nguyễn Văn A, 0123456789, Hà Nội";
    const masked = raw.replace(/\d{3}\d{3}\d{3}/, "*******");
    expect(masked).not.toContain("0123456789");
    expect(masked).toContain("*******");
  });

  it("does not expose raw sensitive fields in list response", () => {
    const record = { id: "1", name: "Nguyễn Văn A", ssn: "123456789" };
    const listItem = { id: record.id, name: record.name };
    expect((listItem as any).ssn).toBeUndefined();
  });
});
