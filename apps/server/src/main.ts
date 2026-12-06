import "dotenv/config";
import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { DocumentBuilder, SwaggerModule } from "@nestjs/swagger";
import { AppModule } from "./app.module.js";
import { ApiErrorFilter } from "./common/filters/api-error.filter.js";
import { ApiResponseInterceptor } from "./common/interceptors/api-response.interceptor.js";
import { ENVIRONMENT } from "./config/environment.js";
import type { Environment } from "./config/environment.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  const environment = app.get<Environment>(ENVIRONMENT);
  app.setGlobalPrefix("api");
  app.enableShutdownHooks();
  app.enableCors({
    origin: environment.CORS_ORIGINS,
    credentials: false,
    allowedHeaders: ["Content-Type", "Authorization", "Range", "X-Installation-Token"],
    exposedHeaders: ["Accept-Ranges", "Content-Range"],
    maxAge: 600,
  });
  app.useGlobalFilters(new ApiErrorFilter());
  app.useGlobalInterceptors(new ApiResponseInterceptor());
  const openApi = new DocumentBuilder()
    .setTitle("Zynema API")
    .setVersion("1")
    .addBearerAuth()
    .build();
  SwaggerModule.setup("api/docs", app, () => SwaggerModule.createDocument(app, openApi));
  await app.listen(environment.PORT, "0.0.0.0");
}
await bootstrap();
