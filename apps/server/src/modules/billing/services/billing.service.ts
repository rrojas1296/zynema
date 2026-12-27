import {
  BadRequestException,
  ConflictException,
  ForbiddenException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { createHash } from "node:crypto";
import type { Prisma, BillingRequestStatus } from "../../../generated/prisma/client.js";
import { PrismaService } from "../../../prisma/services/prisma.service.js";
import { activeAccount, type Account } from "../../auth/utils/session-account.js";
import { renewalExpiration } from "../../users/utils/subscription.js";
import type { BillingPayload } from "../schemas/billing.schemas.js";
import { validateEvidence, type EvidenceUpload } from "../utils/evidence.js";
import { BillingSettingsService } from "./billing-settings.service.js";
import { PaymentReceiptStorageService } from "./payment-receipt-storage.service.js";

// Never select bytes/fingerprint/internal review identity into JSON responses.
export const billingRequestSelect = {
  id: true,
  userId: true,
  status: true,
  planName: true,
  months: true,
  amountCents: true,
  currency: true,
  method: true,
  reference: true,
  paidAt: true,
  notes: true,
  hasEvidence: true,
  createdAt: true,
  reviewedAt: true,
  reviewReason: true,
  previousExpiresAt: true,
  newExpiresAt: true,
} satisfies Prisma.BillingRequestSelect;
const userSelect = { id: true, name: true, email: true, role: true } as const;

export function billingReviewScope(actor: Account): Prisma.UserWhereInput {
  if (actor.role === "ROOT") return { role: { in: ["USER", "ADMIN"] } };
  if (actor.role === "ADMIN") return { role: "USER" };
  throw new ForbiddenException("FORBIDDEN");
}

export function paymentFingerprint(input: BillingPayload, evidence?: Uint8Array | null) {
  // Explicit order and normalized optional notes make semantically identical retries stable.
  return createHash("sha256")
    .update(
      JSON.stringify({
        planId: input.planId,
        method: input.method,
        reference: input.reference,
        paidAt: input.paidAt,
        notes: input.notes ?? "",
        channel: input.channel,
        evidence: evidence ? createHash("sha256").update(evidence).digest("hex") : null,
      }),
    )
    .digest("hex");
}

@Injectable()
export class BillingService {
  private readonly logger = new Logger(BillingService.name);

  constructor(
    private readonly db: PrismaService,
    private readonly settings: BillingSettingsService,
    private readonly receipts: PaymentReceiptStorageService,
  ) {}

  listOwn(userId: string) {
    return this.db.billingRequest.findMany({
      where: { userId },
      select: billingRequestSelect,
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
  }

  listAdmin(actor: Account, status?: BillingRequestStatus) {
    return this.db.billingRequest.findMany({
      where: { ...(status ? { status } : {}), user: billingReviewScope(actor) },
      select: { ...billingRequestSelect, user: { select: userSelect } },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: 100,
    });
  }

  async submit(actor: Account, input: BillingPayload, file?: EvidenceUpload) {
    const receivedAt = new Date();
    const evidence = await validateEvidence(file);
    const fingerprint = paymentFingerprint(input, evidence?.bytes);
    let uploadedPublicId: string | undefined;
    let transactionBodyFinished = false;
    try {
      return await this.db.$transaction(
        async (tx) => {
          const user = await this.lockUser(tx, actor.id);
          const previous = await tx.billingRequest.findUnique({
            where: { userId_operationId: { userId: actor.id, operationId: input.operationId } },
            select: { ...billingRequestSelect, fingerprint: true },
          });
          if (previous) {
            // Updated clients omit paidAt; recognize the exact historical command without it too.
            const matchesLegacy =
              previous.fingerprint !== fingerprint &&
              input.paidAt === undefined &&
              previous.fingerprint ===
                paymentFingerprint(
                  { ...input, paidAt: previous.paidAt.toISOString() },
                  evidence?.bytes,
                );
            if (previous.fingerprint !== fingerprint && !matchesLegacy)
              throw new ConflictException("BILLING_OPERATION_CONFLICT");
            const { fingerprint: _fingerprint, ...response } = previous;
            return response;
          }
          // Preserve retries of historical requests, but require an image for every new request.
          if (!evidence) throw new BadRequestException("BILLING_EVIDENCE_REQUIRED");
          await tx.$queryRaw`SELECT "id" FROM "BillingSettings" WHERE "id" = 'manual' FOR SHARE`;
          const settings = await this.settings.get(tx);
          if (!settings.enabled || (input.channel === "ANDROID" && !settings.androidEnabled))
            throw new ForbiddenException("BILLING_DISABLED");
          const plan = settings.plans.find((plan) => plan.id === input.planId && plan.enabled);
          if (!plan || !settings.methods.includes(input.method))
            throw new ConflictException("BILLING_OPTION_UNAVAILABLE");
          if (!user.activationPending && user.expiresAt === null)
            throw new ConflictException("UNLIMITED_SUBSCRIPTION");
          if (
            await tx.billingRequest.findFirst({
              where: { userId: actor.id, status: "PENDING" },
              select: { id: true },
            })
          )
            throw new ConflictException("BILLING_REQUEST_PENDING");
          uploadedPublicId = await this.receipts.upload(evidence);
          const request = await tx.billingRequest.create({
            data: {
              userId: actor.id,
              operationId: input.operationId,
              fingerprint,
              planName: plan.name,
              months: plan.months,
              amountCents: plan.amountCents,
              currency: plan.currency,
              method: input.method,
              reference: input.reference,
              // Legacy paidAt input is accepted for old clients/retries, never trusted as a clock.
              paidAt: receivedAt,
              createdAt: receivedAt,
              notes: input.notes || null,
              channel: input.channel,
              hasEvidence: true,
              evidencePublicId: uploadedPublicId,
              evidenceMime: evidence.mime,
            },
            select: billingRequestSelect,
          });
          await this.audit(tx, actor.id, request.id, "BILLING_REQUEST_CREATED");
          transactionBodyFinished = true;
          return request;
        },
        { timeout: 45_000 },
      );
    } catch (error) {
      if (uploadedPublicId && !transactionBodyFinished) {
        try {
          await this.receipts.destroy(uploadedPublicId);
        } catch {
          this.logger.warn(`Receipt rollback cleanup deferred: ${uploadedPublicId}`);
        }
      } else if (uploadedPublicId) {
        // A transport failure during commit does not prove rollback. Never delete a possibly attached receipt.
        this.logger.warn(`Receipt commit outcome requires reconciliation: ${uploadedPublicId}`);
      }
      throw error;
    }
  }

  async cancel(actor: Account, id: string) {
    return this.db.$transaction(async (tx) => {
      await this.lockUser(tx, actor.id);
      const current = await tx.billingRequest.findFirst({
        where: { id, userId: actor.id },
        select: billingRequestSelect,
      });
      if (!current) throw new NotFoundException("NOT_FOUND");
      if (current.status === "CANCELLED") return current;
      if (current.status !== "PENDING") throw new ConflictException("BILLING_REQUEST_REVIEWED");
      const request = await tx.billingRequest.update({
        where: { id },
        data: { status: "CANCELLED", reviewedAt: new Date(), reviewedById: actor.id },
        select: billingRequestSelect,
      });
      await this.audit(tx, actor.id, id, "BILLING_REQUEST_CANCELLED");
      return request;
    });
  }

  async review(actor: Account, id: string, action: "APPROVED" | "REJECTED", reason?: string) {
    const scope = billingReviewScope(actor);
    return this.db.$transaction(async (tx) => {
      // Always lock User before reading/mutating a request: same ordering as submit/cancel/admin renewals.
      const target = await tx.billingRequest.findFirst({
        where: { id, user: scope },
        select: { userId: true },
      });
      if (!target) throw new NotFoundException("NOT_FOUND");
      const user = await this.lockUser(tx, target.userId);
      const current = await tx.billingRequest.findFirst({
        where: { id, user: scope },
        select: billingRequestSelect,
      });
      if (!current) throw new NotFoundException("NOT_FOUND");
      if (current.status === action) return current;
      if (current.status !== "PENDING") throw new ConflictException("BILLING_REQUEST_REVIEWED");
      const now = new Date();
      let newExpiresAt: Date | undefined;
      if (action === "APPROVED") {
        if (!user.activationPending && user.expiresAt === null)
          throw new ConflictException("UNLIMITED_SUBSCRIPTION");
        newExpiresAt = renewalExpiration(
          user.activationPending ? null : user.expiresAt,
          current.months,
          now,
        );
        // Suspension and password/device restrictions are deliberately untouched.
        await tx.user.update({
          where: { id: user.id },
          data: { activationPending: false, expiresAt: newExpiresAt },
        });
      }
      const request = await tx.billingRequest.update({
        where: { id },
        data: {
          status: action,
          reviewedAt: now,
          reviewedById: actor.id,
          reviewReason: action === "REJECTED" ? reason : null,
          ...(newExpiresAt ? { previousExpiresAt: user.expiresAt, newExpiresAt } : {}),
        },
        select: billingRequestSelect,
      });
      await this.audit(tx, actor.id, id, `BILLING_REQUEST_${action}`);
      return request;
    });
  }

  async evidence(actor: Account, id: string) {
    // Expired admins may manage their own payment, not review somebody else's evidence.
    const canReview =
      actor.role !== "USER" &&
      Boolean(
        await this.db.user.findFirst({
          where: { id: actor.id, ...activeAccount(new Date()) },
          select: { id: true },
        }),
      );
    const scope: Prisma.BillingRequestWhereInput = canReview
      ? { OR: [{ userId: actor.id }, { user: billingReviewScope(actor) }] }
      : { userId: actor.id };
    const request = await this.db.billingRequest.findFirst({
      where: { id, ...scope },
      select: { hasEvidence: true, evidence: true, evidencePublicId: true, evidenceMime: true },
    });
    if (!request?.hasEvidence || !request.evidenceMime) throw new NotFoundException("NOT_FOUND");
    if (request.evidencePublicId)
      return {
        bytes: await this.receipts.download(request.evidencePublicId, request.evidenceMime),
        mime: request.evidenceMime,
      };
    // Legacy BYTEA receipts remain private and readable without a bulk migration.
    if (!request.evidence) throw new NotFoundException("NOT_FOUND");
    return { bytes: request.evidence, mime: request.evidenceMime };
  }

  async cleanupEvidence(actor: Account, dryRun: boolean) {
    const before = new Date(Date.now() - 90 * 86_400_000);
    const where = {
      hasEvidence: true,
      status: { not: "PENDING" as const },
      reviewedAt: { lt: before },
      user: billingReviewScope(actor),
    };
    if (dryRun) return { count: await this.db.billingRequest.count({ where }), dryRun, before };
    const candidates = await this.db.billingRequest.findMany({ where, select: { id: true } });
    let count = 0;
    for (const candidate of candidates) {
      count += await this.db.$transaction(
        async (tx) => {
          await tx.$queryRaw`SELECT "id" FROM "BillingRequest" WHERE "id" = ${candidate.id}::uuid FOR UPDATE`;
          const request = await tx.billingRequest.findFirst({
            where: { ...where, id: candidate.id },
            select: { id: true, evidencePublicId: true },
          });
          if (!request) return 0;
          if (request.evidencePublicId) await this.receipts.destroy(request.evidencePublicId);
          await tx.billingRequest.update({
            where: { id: request.id },
            data: {
              evidence: null,
              evidencePublicId: null,
              evidenceMime: null,
              hasEvidence: false,
            },
          });
          await this.audit(tx, actor.id, request.id, "BILLING_EVIDENCE_PURGED");
          return 1;
        },
        { timeout: 30_000 },
      );
    }
    return { count, dryRun, before };
  }

  async cleanupOrphanEvidence(actor: Account, dryRun: boolean, cursor?: string) {
    // Orphan assets have no account association, so only ROOT can reconcile this inventory.
    if (actor.role !== "ROOT") throw new ForbiddenException("FORBIDDEN");
    const before = new Date(Date.now() - 90 * 86_400_000);
    const { publicIds, nextCursor } = await this.receipts.listExpiredCandidates(before, cursor);
    const attached = new Set(
      (
        await this.db.billingRequest.findMany({
          where: { evidencePublicId: { in: publicIds } },
          select: { evidencePublicId: true },
        })
      ).map((request) => request.evidencePublicId),
    );
    const orphans = publicIds.filter((id) => !attached.has(id));
    if (!dryRun) {
      await this.audit(
        this.db,
        actor.id,
        actor.id,
        `BILLING_ORPHAN_EVIDENCE_PURGE_STARTED_${orphans.length}`,
      );
      for (const publicId of orphans) {
        await this.receipts.destroy(publicId);
      }
      await this.audit(
        this.db,
        actor.id,
        actor.id,
        `BILLING_ORPHAN_EVIDENCE_PURGED_${orphans.length}`,
      );
    }
    return { count: orphans.length, dryRun, before, nextCursor };
  }

  private async lockUser(tx: Prisma.TransactionClient, id: string) {
    await tx.$queryRaw`SELECT "id" FROM "User" WHERE "id" = ${id}::uuid FOR UPDATE`;
    const user = await tx.user.findFirst({
      where: { id, deleted: false },
      select: { id: true, expiresAt: true, activationPending: true },
    });
    if (!user) throw new NotFoundException("NOT_FOUND");
    return user;
  }

  private audit(tx: Prisma.TransactionClient, actorId: string, subjectId: string, action: string) {
    return tx.activityLog.create({ data: { userId: actorId, subjectId, action } });
  }
}
