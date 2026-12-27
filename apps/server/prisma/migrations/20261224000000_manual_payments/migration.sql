ALTER TABLE "User" ADD COLUMN "activationPending" BOOLEAN NOT NULL DEFAULT false;

CREATE TYPE "BillingRequestStatus" AS ENUM ('PENDING', 'APPROVED', 'REJECTED', 'CANCELLED');
CREATE TABLE "BillingSettings" (
  "id" TEXT PRIMARY KEY DEFAULT 'manual',
  "enabled" BOOLEAN NOT NULL DEFAULT false,
  "registrationEnabled" BOOLEAN NOT NULL DEFAULT false,
  "androidEnabled" BOOLEAN NOT NULL DEFAULT false,
  "instructions" TEXT NOT NULL DEFAULT '',
  "methods" TEXT[] NOT NULL DEFAULT ARRAY[]::TEXT[],
  "plans" JSONB NOT NULL DEFAULT '[]',
  "updatedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT "BillingSettings_singleton" CHECK ("id" = 'manual')
);
INSERT INTO "BillingSettings" ("id") VALUES ('manual');

CREATE TABLE "BillingRequest" (
  "id" UUID PRIMARY KEY,
  "userId" UUID NOT NULL REFERENCES "User"("id") ON DELETE RESTRICT ON UPDATE CASCADE,
  "operationId" UUID NOT NULL,
  "fingerprint" TEXT NOT NULL,
  "status" "BillingRequestStatus" NOT NULL DEFAULT 'PENDING',
  "planName" TEXT NOT NULL,
  "months" INTEGER NOT NULL CHECK ("months" BETWEEN 1 AND 120),
  "amountCents" INTEGER NOT NULL CHECK ("amountCents" > 0),
  "currency" TEXT NOT NULL DEFAULT 'PEN' CHECK ("currency" = 'PEN'),
  "method" TEXT NOT NULL CHECK ("method" IN ('YAPE', 'PLIN', 'TRANSFER')),
  "reference" TEXT NOT NULL,
  "paidAt" TIMESTAMP(3) NOT NULL,
  "notes" TEXT,
  "channel" TEXT NOT NULL CHECK ("channel" IN ('WEB', 'ANDROID')),
  "hasEvidence" BOOLEAN NOT NULL DEFAULT false,
  "evidence" BYTEA,
  "evidenceMime" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "reviewedAt" TIMESTAMP(3),
  "reviewedById" UUID,
  "reviewReason" TEXT,
  "previousExpiresAt" TIMESTAMP(3),
  "newExpiresAt" TIMESTAMP(3),
  CONSTRAINT "BillingRequest_evidence_size" CHECK (octet_length("evidence") <= 5242880),
  CONSTRAINT "BillingRequest_evidence_type" CHECK ("evidenceMime" IS NULL OR "evidenceMime" IN ('image/jpeg', 'image/png', 'image/webp')),
  CONSTRAINT "BillingRequest_evidence_present" CHECK (("evidence" IS NOT NULL AND "evidenceMime" IS NOT NULL AND "hasEvidence") OR ("evidence" IS NULL AND "evidenceMime" IS NULL AND NOT "hasEvidence"))
);
CREATE UNIQUE INDEX "BillingRequest_userId_operationId_key" ON "BillingRequest"("userId", "operationId");
CREATE UNIQUE INDEX "BillingRequest_one_pending_per_user" ON "BillingRequest"("userId") WHERE "status" = 'PENDING';
CREATE INDEX "BillingRequest_userId_createdAt_idx" ON "BillingRequest"("userId", "createdAt");
CREATE INDEX "BillingRequest_status_createdAt_idx" ON "BillingRequest"("status", "createdAt");
