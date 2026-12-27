import { Inject, Injectable } from "@nestjs/common";
import type { OnModuleDestroy } from "@nestjs/common";
import { PrismaPg } from "@prisma/adapter-pg";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { PrismaClient } from "../../../generated/prisma/client.js";

export interface UploadOperationGuard {
  assertHeld(): Promise<void>;
  signal: AbortSignal;
}

/**
 * A dedicated connection holds a PostgreSQL transaction advisory lock across
 * external operations. Domain writes use the normal pool and commit BEFORE
 * publication/cleanup, rather than being rolled back with this lock transaction.
 * A separate pool also prevents lock waiters starving the domain-write pool.
 */
@Injectable()
export class UploadLockService implements OnModuleDestroy {
  private readonly locks: PrismaClient;
  private readonly timeout: number;

  constructor(@Inject(ENVIRONMENT) environment: Environment) {
    this.timeout = environment.UPLOAD_LOCK_TIMEOUT_SECONDS * 1000;
    this.locks = new PrismaClient({
      adapter: new PrismaPg({
        connectionString: environment.DATABASE_URL,
        max: environment.UPLOAD_WORKER_CONCURRENCY + 2,
        connectionTimeoutMillis: 5_000,
        statement_timeout: 35_000,
        idle_in_transaction_session_timeout: 0,
      }),
    });
  }

  run<T>(id: string, action: (guard: UploadOperationGuard) => Promise<T>, externalSignal?: AbortSignal,
    whenBusy?: () => Promise<T>): Promise<T> {
    // PostgreSQL UUID identity is case-insensitive; textual aliases MUST share one lock.
    id = id.toLowerCase();
    return this.locks.$transaction(
      async (tx) => {
        await tx.$executeRaw`SET LOCAL lock_timeout = '30s'`;
        if (whenBusy) {
          const [lock] = await tx.$queryRaw<{ acquired: boolean }[]>`SELECT pg_try_advisory_xact_lock(hashtextextended(${`upload:${id}`}, 0)) AS acquired`;
          if (!lock.acquired) return whenBusy();
        } else {
          await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${`upload:${id}`}, 0))::text`;
        }
        const controller = new AbortController();
        const deadline = setTimeout(() => controller.abort(), this.timeout - 60_000);
        const signal = AbortSignal.any([controller.signal, ...(externalSignal ? [externalSignal] : [])]);
        const assertHeld = async () => {
          signal.throwIfAborted();
          try {
            await tx.$queryRaw`SELECT 1`;
          } catch (error) {
            controller.abort();
            throw error;
          }
          signal.throwIfAborted();
        };
        // Detect a terminated lock connection while a stream is still active.
        let checking = false;
        const heartbeat = setInterval(() => {
          if (checking) return;
          checking = true;
          void assertHeld().catch(() => controller.abort()).finally(() => { checking = false; });
        }, 5_000);
        try {
          const result = await action({ assertHeld, signal });
          await assertHeld();
          return result;
        } finally {
          clearTimeout(deadline);
          clearInterval(heartbeat);
          controller.abort();
        }
      },
      { maxWait: 5_000, timeout: this.timeout },
    );
  }

  onModuleDestroy() {
    return this.locks.$disconnect();
  }
}
