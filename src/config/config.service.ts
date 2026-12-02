import { ConfigService } from "@nestjs/config";
import * as dotenv from "dotenv";

// Load .env so the standalone config service reads secrets even outside
// the Nest ConfigModule bootstrap (e.g. passport strategies, seed scripts).
dotenv.config();

export const configService = new ConfigService();
