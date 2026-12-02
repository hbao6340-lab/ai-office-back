// Set a dedicated test database before any module imports resolve Prisma connections.
process.env.DATABASE_URL = "file:./test.db";

import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import * as fs from "fs";
import { execSync } from "child_process";
import { join } from "path";
import request from "supertest";
import { AppModule } from "../app.module";

const root = join(__dirname, "..", "..");

beforeAll(async () => {
  const testDb = join(root, "test.db");
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
  // Create schema from prisma, then seed roles/departments/agents
  execSync("npx prisma db push --skip-generate", { cwd: root, stdio: "pipe", env: { ...process.env, DATABASE_URL: "file:./test.db" } });
  execSync("npx tsx prisma/seed.ts", { cwd: root, stdio: "pipe", env: { ...process.env, DATABASE_URL: "file:./test.db" } });
});

afterAll(async () => {
  const testDb = join(root, "test.db");
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
});

let app: INestApplication;
let token: string;
let deptId: string;
let agentId: string;

const listOf = (res: any): any[] => {
  const b = res && res.body;
  const d = b && b.data;
  if (Array.isArray(b)) return b;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.data)) return d.data;
  return [];
};

beforeAll(async () => {
  const moduleFixture: TestingModule = await Test.createTestingModule({
    imports: [AppModule],
  }).compile();
  app = moduleFixture.createNestApplication();
  app.setGlobalPrefix("/api/v1");
  await app.init();

  await request(app.getHttpServer())
    .post("/api/v1/auth/setup/ceo")
    .send({
      email: "ceo.test@company.local",
      username: "ceo.test",
      password: "CeoPass123!",
      fullName: "CEO Test",
      setupToken: "dev-setup-token",
    });

  const login = await request(app.getHttpServer())
    .post("/api/v1/auth/login")
    .send({ username: "ceo.test", password: "CeoPass123!" });
  expect(login.status).toBeGreaterThanOrEqual(200);
  expect(login.status).toBeLessThan(300);
  const loginBody = login.body.data || login.body;
  token = loginBody.accessToken;
  expect(token).toBeDefined();

  const depts = await request(app.getHttpServer())
    .get("/api/v1/departments")
    .set("Authorization", `Bearer ${token}`);
  expect(depts.status).toBeGreaterThanOrEqual(200);
  expect(depts.status).toBeLessThan(300);
  const deptArr = listOf(depts);
  expect(deptArr.length).toBeGreaterThan(0);
  deptId = deptArr[0].id;

  const agents = await request(app.getHttpServer())
    .get("/api/v1/agents")
    .set("Authorization", `Bearer ${token}`);
  expect(agents.status).toBeGreaterThanOrEqual(200);
  expect(agents.status).toBeLessThan(300);
  const agentArr = listOf(agents);
  expect(agentArr.length).toBe(9);
  const specialist = agentArr.find((a: any) => a.agentCode === "doan_specialist");
  agentId = specialist.id;
});

afterAll(async () => {
  await app.close();
});

describe("Auth & Organization (integration)", () => {
  it("setup status is initialized after bootstrap", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/auth/setup/status");
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body;
    const initialized = (body && body.data !== undefined) ? body.data.initialized : body.initialized;
    expect(initialized).toBe(true);
  });

  it("setup CEO is idempotent (already initialized)", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/auth/setup/ceo")
      .send({
        email: "ceo.test@company.local",
        username: "ceo.test",
        password: "CeoPass123!",
        fullName: "CEO Test",
        setupToken: "dev-setup-token",
      });
    expect(res.status).toBe(409);
  });

  it("rejects invalid setup token", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/auth/setup/ceo")
      .send({
        email: "x@y.local",
        username: "x",
        password: "p",
        fullName: "X",
        setupToken: "wrong",
      });
    expect(res.status).toBe(401);
  });

  it("CEO can log in", async () => {
    const res = await ceoLogin();
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body.data || res.body;
    token = body.accessToken;
    expect(token).toBeDefined();
  });

  it("CEO sees all four departments", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/v1/departments")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const codes = listOf(res).map((d: any) => d.code).sort();
    expect(codes).toEqual(["DOAN", "HANH_CHINH", "HO_SO_DOI_TUONG", "TUYEN_TRUYEN"]);
  });

  it("CEO can see all 9 agents", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/v1/agents")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    expect(listOf(res).length).toBe(9);
  });

  it("task create, list, assign flow", async () => {
    const create = await request(app.getHttpServer())
      .post("/api/v1/tasks")
      .set("Authorization", `Bearer ${token}`)
      .send({ title: "Integration test task", description: "desc", departmentId: deptId, priority: "High" });
    expect(create.status).toBeGreaterThanOrEqual(200);
    expect(create.status).toBeLessThan(300);
    const taskId = (create.body.data || create.body).id;

    const list = await request(app.getHttpServer())
      .get("/api/v1/tasks")
      .set("Authorization", `Bearer ${token}`);
    expect(list.body.data.some((t: any) => t.id === taskId)).toBe(true);

    const assign = await request(app.getHttpServer())
      .post(`/api/v1/tasks/${taskId}/assign`)
      .set("Authorization", `Bearer ${token}`)
      .send({ assignedAgentId: agentId });
    expect(assign.status).toBeGreaterThanOrEqual(200);
    expect(assign.status).toBeLessThan(300);
    const assigned = assign.body.data || assign.body;
    expect(assigned.status).toBe("Assigned");
    expect(assigned.assignedAgentId).toBe(agentId);
  });

  it("approval submit, approve, reject conflict transitions", async () => {
    const submit = await request(app.getHttpServer())
      .post("/api/v1/approvals")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Test approval",
        actionType: "publish_content",
        riskLevel: "Medium",
        departmentId: deptId,
      });
    expect(submit.status).toBeGreaterThanOrEqual(200);
    expect(submit.status).toBeLessThan(300);
    const id = (submit.body.data || submit.body).id;

    const approve = await request(app.getHttpServer())
      .post(`/api/v1/approvals/${id}/approve`)
      .set("Authorization", `Bearer ${token}`)
      .send({ comments: "OK" });
    expect(approve.status).toBeGreaterThanOrEqual(200);
    expect(approve.status).toBeLessThan(300);
    expect((approve.body.data || approve.body).status).toBe("Approved");

    const again = await request(app.getHttpServer())
      .post(`/api/v1/approvals/${id}/reject`)
      .set("Authorization", `Bearer ${token}`);
    expect(again.status).toBe(409);
  });

  it("unauthorized access is rejected", async () => {
    const res = await request(app.getHttpServer()).get("/api/v1/departments");
    expect(res.status).toBe(401);
  });

  function ceoLogin() {
    return request(app.getHttpServer())
      .post("/api/v1/auth/login")
      .send({ username: "ceo.test", password: "CeoPass123!" });
  }
});
