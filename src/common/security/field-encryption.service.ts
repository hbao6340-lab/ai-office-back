import * as crypto from "crypto";

/**
 * Field-level encryption for sensitive personal data (dossiers).
 * Uses AES-256-GCM (authenticated encryption).
 *
 * The FIELD_ENCRYPTION_KEY env var must be a 32-byte base64-encoded key.
 * Never log or expose the key or plaintext sensitive data.
 */
export class FieldEncryptionService {
  private readonly key: Buffer;

  constructor() {
    const raw = process.env.FIELD_ENCRYPTION_KEY;
    if (!raw) {
      throw new Error("FIELD_ENCRYPTION_KEY environment variable is required");
    }
    this.key = Buffer.from(raw, "base64");
    if (this.key.length !== 32) {
      throw new Error(
        `FIELD_ENCRYPTION_KEY must decode to 32 bytes (got ${this.key.length})`,
      );
    }
  }

  encrypt(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv("aes-256-gcm", this.key, iv);
    const encrypted = Buffer.concat([
      cipher.update(plaintext, "utf8"),
      cipher.final(),
    ]);
    const authTag = cipher.getAuthTag();
    // Format: iv:authTag:ciphertext (all base64)
    return `${iv.toString("base64")}:${authTag.toString("base64")}:${encrypted.toString("base64")}`;
  }

  decrypt(ciphertext: string): string {
    const parts = ciphertext.split(":");
    if (parts.length !== 3) {
      throw new Error("Invalid encrypted data format");
    }
    const iv = Buffer.from(parts[0], "base64");
    const authTag = Buffer.from(parts[1], "base64");
    const encrypted = Buffer.from(parts[2], "base64");
    const decipher = crypto.createDecipheriv("aes-256-gcm", this.key, iv);
    decipher.setAuthTag(authTag);
    return Buffer.concat([
      decipher.update(encrypted),
      decipher.final(),
    ]).toString("utf8");
  }

  /**
   * Encrypt a structured object (e.g. personal data fields) and store as a string.
   */
  encryptObject(obj: Record<string, unknown>): string {
    return this.encrypt(JSON.stringify(obj));
  }

  /**
   * Decrypt an encrypted string back into a structured object.
   */
  decryptObject<T extends Record<string, unknown>>(ciphertext: string): T {
    return JSON.parse(this.decrypt(ciphertext)) as T;
  }
}

let encryptionService: FieldEncryptionService | null = null;

export function getEncryptionService(): FieldEncryptionService {
  if (!encryptionService) {
    encryptionService = new FieldEncryptionService();
  }
  return encryptionService;
}
