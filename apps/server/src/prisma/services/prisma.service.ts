import { Inject, Injectable } from "@nestjs/common";
import type { OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENVIRONMENT } from "../../config/environment.js";
import type { Environment } from "../../config/environment.js";
import { PrismaClient } from "../../generated/prisma/client.js";

@Injectable()
export class PrismaService extends PrismaClient implements OnModuleDestroy {
  constructor(@Inject(ENVIRONMENT) environment: Environment) {
    super({
      adapter: new PrismaPg({
        connectionString: environment.DATABASE_URL,
        connectionTimeoutMillis: 5_000,
        statement_timeout: 15_000,
        max: 10,
      }),
    });
  }

  onModuleDestroy() {
    return this.$disconnect();
  }
}
