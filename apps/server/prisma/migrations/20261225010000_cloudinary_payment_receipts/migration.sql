-- Keep existing BYTEA receipts readable; only new receipts use authenticated Cloudinary assets.
ALTER TABLE "BillingRequest" ADD COLUMN "evidencePublicId" TEXT;
ALTER TABLE "BillingRequest" DROP CONSTRAINT "BillingRequest_evidence_present";
ALTER TABLE "BillingRequest" ADD CONSTRAINT "BillingRequest_evidence_present" CHECK (
  (("evidence" IS NOT NULL AND "evidencePublicId" IS NULL
    OR "evidence" IS NULL AND "evidencePublicId" IS NOT NULL)
    AND "evidenceMime" IS NOT NULL AND "hasEvidence")
  OR ("evidence" IS NULL AND "evidencePublicId" IS NULL
    AND "evidenceMime" IS NULL AND NOT "hasEvidence")
);
CREATE UNIQUE INDEX "BillingRequest_evidencePublicId_key" ON "BillingRequest"("evidencePublicId");
ALTER TABLE "BillingRequest" ADD CONSTRAINT "BillingRequest_evidenceStorage_check"
  CHECK ("evidencePublicId" IS NULL OR (
    "evidencePublicId" LIKE 'payment-receipts/%'
    AND "evidence" IS NULL
    AND "hasEvidence" = true
    AND "evidenceMime" IS NOT NULL
  ));
