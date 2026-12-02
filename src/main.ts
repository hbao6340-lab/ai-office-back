import * as dotenv from "dotenv";
dotenv.config();

import { NestFactory } from "@nestjs/core";
import { ValidationPipe, Logger } from "@nestjs/common";
import helmet from "helmet";
import { AppModule } from "./app.module";
import { HttpExceptionFilter } from "./common/filters/http-exception.filter";
import { TransformInterceptor } from "./common/interceptors/transform.interceptor";
import { TimeoutInterceptor } from "./common/interceptors/timeout.interceptor";
import { configService } from "./config/config.service";
import { DocumentProcessingExceptionFilter } from "./common/filters/document-processing.filter";

async function bootstrap() {
  const logger = new Logger("Bootstrap");
  const app = await NestFactory.create(AppModule, {
    logger: ["error", "warn", "log", "debug"],
  });

  const globalPrefix = configService.get("API_PREFIX") || "/api/v1";
  app.setGlobalPrefix(globalPrefix);

  app.enableCors({
    origin: configService.get("FRONTEND_URL") || "http://localhost:3000",
    credentials: true,
  });

  app.use(helmet());
  app.useGlobalPipes(
    new ValidationPipe({
      whitelist: true,
      forbidNonWhitelisted: true,
      transform: true,
      transformOptions: { enableImplicitConversion: true },
    })
  );

  app.useGlobalFilters(new HttpExceptionFilter(), new DocumentProcessingExceptionFilter());
  app.useGlobalInterceptors(new TransformInterceptor(), new TimeoutInterceptor());

  const port = Number(configService.get("PORT")) || 4000;
  await app.listen(port);
  logger.log(`AI Virtual Office API listening on port ${port} (prefix: ${globalPrefix})`);
  logger.log(`Environment: ${configService.get("NODE_ENV") || "development"}`);
}

bootstrap().catch((err) => {
  console.error("Failed to bootstrap application", err);
  process.exit(1);
});
