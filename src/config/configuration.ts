import { registerAs } from "@nestjs/config";

export const configuration = registerAs("app", () => ({
  nodeEnv: process.env.NODE_ENV || "development",
  port: parseInt(process.env.PORT || "4000", 10),
  apiPrefix: process.env.API_PREFIX || "/api/v1",
  frontendUrl: process.env.FRONTEND_URL || "http://localhost:3000",

  sessionSecret: process.env.SESSION_SECRET || "dev-session-secret-change-me-32",
  jwtAccessSecret: process.env.JWT_ACCESS_SECRET || "dev-access-secret-change-me-32-chars",
  jwtRefreshSecret: process.env.JWT_REFRESH_SECRET || "dev-refresh-secret-change-me-32-chars",
  jwtAccessTtl: process.env.JWT_ACCESS_TTL || "15m",
  jwtRefreshTtl: process.env.JWT_REFRESH_TTL || "7d",
  bcryptRounds: parseInt(process.env.BCRYPT_ROUNDS || "12", 10),

  databaseUrl: process.env.DATABASE_URL || "file:./dev.db",
  redisUrl: process.env.REDIS_URL || "redis://localhost:6379",

  minioEndpoint: process.env.MINIO_ENDPOINT || "localhost",
  minioPort: parseInt(process.env.MINIO_PORT || "9000", 10),
  minioUseSsl: process.env.MINIO_USE_SSL === "true",
  minioAccessKey: process.env.MINIO_ACCESS_KEY || "minioadmin",
  minioSecretKey: process.env.MINIO_SECRET_KEY || "minioadmin",
  minioBucket: process.env.MINIO_BUCKET || "ai-office-files",

  aiDefaultProvider: process.env.AI_DEFAULT_PROVIDER || "ollama",
  ollamaBaseUrl: process.env.OLLAMA_BASE_URL || "http://localhost:11434",
  openaiApiKey: process.env.OPENAI_API_KEY || "",
  anthropicApiKey: process.env.ANTHROPIC_API_KEY || "",
  geminiApiKey: process.env.GEMINI_API_KEY || "",

  smtpHost: process.env.SMTP_HOST || "",
  smtpPort: parseInt(process.env.SMTP_PORT || "587", 10),
  smtpUser: process.env.SMTP_USER || "",
  smtpPass: process.env.SMTP_PASS || "",
  smtpFrom: process.env.SMTP_FROM || "noreply@localhost",

  fieldEncryptionKey: process.env.FIELD_ENCRYPTION_KEY || "dev-32-byte-base64-key-abcdef==",
  initialSetupToken: process.env.INITIAL_SETUP_TOKEN || "dev-setup-token",
  ceoEmail: process.env.CEO_EMAIL || "ceo@company.local",

  maxFileSize: parseInt(process.env.MAX_FILE_SIZE || "52428800", 10), // 50 MB
}));
