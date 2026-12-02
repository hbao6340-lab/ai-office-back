import { randomUUID } from "crypto";

/**
 * Generate a UUID v4 for use as a primary key.
 * SQLite does not support function defaults for UUIDs, so IDs are generated
 * in the application layer. On PostgreSQL the schema uses gen_random_uuid().
 */
export function generateId(): string {
  return randomUUID();
}
