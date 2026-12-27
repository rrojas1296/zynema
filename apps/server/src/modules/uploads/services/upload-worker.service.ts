import { Inject, Injectable, Logger } from "@nestjs/common";
import type { OnModuleInit, OnModuleDestroy } from "@nestjs/common";
import { PgBoss } from "pg-boss";
import { ENVIRONMENT } from "../../../config/environment.js";
import type { Environment } from "../../../config/environment.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { cleanupRecheckMs, UploadsService } from "./uploads.service.js";

const queue = "finalize-upload";

@Injectable()
export class UploadWorkerService implements OnModuleInit, OnModuleDestroy {
  private readonly logger = new Logger(UploadWorkerService.name);
  private readonly boss: PgBoss;
  private timer?: ReturnType<typeof setTimeout>;
  private dispatching?: Promise<void>;
  private stopping = false;

  constructor(
    private readonly db: PrismaService,
    private readonly uploads: UploadsService,
    @Inject(ENVIRONMENT) private readonly environment: Environment,
  ) {
    this.boss = new PgBoss({
      connectionString: environment.DATABASE_URL,
      schema: environment.UPLOAD_QUEUE_SCHEMA,
      max: environment.UPLOAD_WORKER_CONCURRENCY + 2,
      monitorIntervalSeconds: 10,
      superviseIntervalSeconds: 10,
    });
    // Do not log driver messages: they can contain connection credentials.
    this.boss.on("error", () => this.logger.error("Upload queue database operation failed"));
  }

  async onModuleInit() {
    // pg-boss owns ONLY this dedicated schema; application migrations remain explicit.
    await this.boss.start();
    await this.boss.createQueue(queue, {
      policy: "exclusive",
      retryLimit: 5,
      retryDelay: 30,
      retryBackoff: true,
      expireInSeconds: this.environment.UPLOAD_LOCK_TIMEOUT_SECONDS + 60,
      heartbeatSeconds: 30,
      retentionSeconds: 7 * 86_400,
    });
    await this.boss.work<{ id: string }>(queue, {
      localConcurrency: this.environment.UPLOAD_WORKER_CONCURRENCY,
      batchSize: 1,
      pollingIntervalSeconds: 1,
      heartbeatRefreshSeconds: 10,
    }, async (jobs) => {
      for (const job of jobs) await this.uploads.process(job.data.id, job.signal);
    });
    await this.tick();
    this.logger.log("Durable upload worker and recovery dispatcher started");
  }

  private async tick() {
    if (this.stopping) return;
    this.dispatching = this.dispatch().catch(() => {
      this.logger.error("Upload dispatch failed; persisted intents will be retried");
    });
    await this.dispatching;
    if (!this.stopping) {
      this.timer = setTimeout(() => void this.tick(), this.environment.UPLOAD_DISPATCH_SECONDS * 1000);
    }
  }

  /** Persistent states form an outbox: publication acknowledgement is never required for recovery. */
  async dispatch() {
    let cursor: string | undefined;
    do {
      const sessions = await this.db.uploadSession.findMany({
        where: {
          OR: [
            { status: { in: ["QUEUED", "PROCESSING"] } },
            { status: "UPLOADING", OR: [{ initialized: false }, { expiresAt: { lte: new Date() } }] },
            { status: { in: ["CANCELLED", "READY"] }, cleanedAt: null },
            { status: { in: ["CANCELLED", "READY"] }, mode: "multipart", cleanedAt: { lte: new Date(Date.now() - cleanupRecheckMs) } },
            { status: "ERROR", sourceComplete: false, expiresAt: { lte: new Date() } },
          ],
        },
        orderBy: { id: "asc" }, take: 100,
        ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
        include: { _count: { select: { parts: true } } },
      });
      for (const session of sessions) {
        if (this.stopping) return;
        // Inspection/assembly failures with all uploaded parts are retained for retry, not expired.
        if (session.status === "ERROR" && session._count.parts === Math.ceil(Number(session.size) / session.partSize)) continue;
        await this.boss.send(queue, { id: session.id }, { singletonKey: session.id });
      }
      cursor = sessions.length === 100 ? sessions.at(-1)!.id : undefined;
    } while (cursor && !this.stopping);
  }

  async onModuleDestroy() {
    this.stopping = true;
    if (this.timer) clearTimeout(this.timer);
    await this.dispatching;
    await this.boss.stop({ graceful: true, timeout: this.environment.UPLOAD_LOCK_TIMEOUT_SECONDS * 1000 });
  }
}
