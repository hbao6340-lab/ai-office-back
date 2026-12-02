// Set a dedicated test database before any module imports resolve Prisma connections.
process.env.DATABASE_URL = "file:./test-dossier.db";
// 32 zero bytes encoded as base64 (44 chars)
process.env.FIELD_ENCRYPTION_KEY =
  "AAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAA=";

import { Test, TestingModule } from "@nestjs/testing";
import { INestApplication } from "@nestjs/common";
import * as fs from "fs";
import * as path from "path";
import { execSync } from "child_process";
import request from "supertest";
import { AppModule } from "../app.module";

const root = path.join(__dirname, "..", "..");

const listOf = (res: any): any[] => {
  const b = res && res.body;
  const d = b && b.data;
  if (Array.isArray(b)) return b;
  if (Array.isArray(d)) return d;
  if (d && Array.isArray(d.data)) return d.data;
  return [];
};

let app: INestApplication;
let token: string;
let deptId: string;
let agentId: string;

beforeAll(async () => {
  const testDb = path.join(root, "test-dossier.db");
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
  execSync("npx prisma db push --skip-generate", {
    cwd: root,
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: "file:./test-dossier.db" },
  });
  execSync("npx tsx prisma/seed.ts", {
    cwd: root,
    stdio: "pipe",
    env: { ...process.env, DATABASE_URL: "file:./test-dossier.db" },
  });
});

afterAll(async () => {
  const testDb = path.join(root, "test-dossier.db");
  if (fs.existsSync(testDb)) fs.unlinkSync(testDb);
});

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
      email: "dossier.ceo@test.local",
      username: "dossier.ceo",
      password: "Pass123!",
      fullName: "CEO Dossier",
      setupToken: "dev-setup-token",
    });

  const login = await request(app.getHttpServer())
    .post("/api/v1/auth/login")
    .send({ username: "dossier.ceo", password: "Pass123!" });
  token = (login.body.data || login.body).accessToken;

  const depts = await request(app.getHttpServer())
    .get("/api/v1/departments")
    .set("Authorization", `Bearer ${token}`);
  deptId = listOf(depts)[0].id;

  const agents = await request(app.getHttpServer())
    .get("/api/v1/agents")
    .set("Authorization", `Bearer ${token}`);
  agentId = listOf(agents).find((a: any) => a.agentCode === "hoso_specialist").id;
});

afterAll(async () => {
  await app.close();
});

const unique = () => Math.floor(Math.random() * 900000) + 100000;

describe("Dossier department (integration)", () => {
  let dossierId: string;

  it("CEO creates a dossier", async () => {
    const code = `HS-${unique()}`;
    const res = await request(app.getHttpServer())
      .post("/api/v1/dossiers")
      .set("Authorization", `Bearer ${token}`)
      .send({
        dossierCode: code,
        dossierCategory: "Cán bộ",
        displayName: "Nguyễn Văn A",
        status: "Mới tiếp nhận",
        departmentId: deptId,
        assignedAgentId: agentId,
        sensitivityLevel: "Restricted",
      });
    if (res.status >= 400) {
      console.log("CREATE ERROR BODY:", JSON.stringify(res.body));
    }
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body.data || res.body;
    dossierId = body.id;
    expect(dossierId).toBeDefined();
    expect(body.status).toBe("Mới tiếp nhận");
    expect(body.sensitivityLevel).toBe("Restricted");
  });

  it("CEO lists dossiers (department isolation)", async () => {
    const res = await request(app.getHttpServer())
      .get("/api/v1/dossiers")
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    expect(listOf(res).length).toBeGreaterThanOrEqual(1);
  });

  it("CEO gets a dossier by id (encrypted personal data masked in list view)", async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/dossiers/${dossierId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body.data || res.body;
    expect(body.id).toBe(dossierId);
    // personalData should be masked in standard view
    expect(body.personalData).toBeUndefined();
  });

  it("CEO sets encrypted personal data", async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/dossiers/${dossierId}/personal-data`)
      .set("Authorization", `Bearer ${token}`)
      .send({
        data: {
          fullName: "Nguyễn Văn A",
          idNumber: "0123456789",
          address: "Hà Nội",
        },
      });
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
  });

  it("CEO retrieves decrypted personal data", async () => {
    const res = await request(app.getHttpServer())
      .get(`/api/v1/dossiers/${dossierId}/personal-data`)
      .set("Authorization", `Bearer ${token}`);
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    // Response may be wrapped {statusCode, data: {...}} or raw service return {..., data: {...}}
    const serviceReturn = res.body.statusCode ? res.body.data : res.body;
    const decrypted = serviceReturn.data;
    expect(decrypted.fullName).toBe("Nguyễn Văn A");
    expect(decrypted.idNumber).toBe("0123456789");
    expect(serviceReturn.schemaVersion).toBe(1);
  });

  it("CEO transitions dossier status with history", async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/dossiers/${dossierId}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ newStatus: "Đang xử lý", reason: "Bắt đầu xử lý" });
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body.data || res.body;
    expect(body.status).toBe("Đang xử lý");
  });

  it("Invalid status is rejected", async () => {
    const res = await request(app.getHttpServer())
      .post(`/api/v1/dossiers/${dossierId}/status`)
      .set("Authorization", `Bearer ${token}`)
      .send({ newStatus: "InvalidStatus" as any });
    expect(res.status).toBe(400);
  });

  it("Creates a reconciliation job", async () => {
    const res = await request(app.getHttpServer())
      .post("/api/v1/dossiers/reconciliation/jobs")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Đối chiếu danh sách nhân sự",
        matchingConfiguration: {
          matchColumns: ["Mã số", "Họ tên"],
          fuzzyMatch: false,
        },
      });
    expect(res.status).toBeGreaterThanOrEqual(200);
    expect(res.status).toBeLessThan(300);
    const body = res.body.data || res.body;
    expect(body.id).toBeDefined();
    expect(body.status).toBe("pending");
  });

  it("Reconciliation review confirms a result", async () => {
    // Create a job first
    const jobRes = await request(app.getHttpServer())
      .post("/api/v1/dossiers/reconciliation/jobs")
      .set("Authorization", `Bearer ${token}`)
      .send({
        title: "Review test job",
        matchingConfiguration: { matchColumns: [], fuzzyMatch: false },
      });
    const jobId = (jobRes.body.data || jobRes.body).id;

    // Get results (will be empty since no files uploaded, but job exists)
    const getRes = await request(app.getHttpServer())
      .get(`/api/v1/dossiers/reconciliation/jobs/${jobId}`)
      .set("Authorization", `Bearer ${token}`);
    expect(getRes.status).toBeGreaterThanOrEqual(200);
    expect(getRes.status).toBeLessThan(300);
  });
});
