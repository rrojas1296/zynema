CREATE TYPE "UploadStatus" AS ENUM ('UPLOADING', 'QUEUED', 'PROCESSING', 'READY', 'ERROR', 'CANCELLED');
ALTER TABLE "UploadSession"
  ADD COLUMN "status" "UploadStatus" NOT NULL DEFAULT 'UPLOADING',
  ADD COLUMN "mode" TEXT NOT NULL DEFAULT 'local',
  ADD COLUMN "partSize" INTEGER NOT NULL DEFAULT 67108864,
  ADD COLUMN "folder" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "originalName" TEXT NOT NULL DEFAULT '',
  ADD COLUMN "targetId" UUID,
  ADD COLUMN "kind" TEXT NOT NULL DEFAULT 'movie',
  ADD COLUMN "lastModified" BIGINT,
  ADD COLUMN "legacy" BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN "initialized" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "sourceComplete" BOOLEAN NOT NULL DEFAULT false,
  ADD COLUMN "cleanedAt" TIMESTAMP(3),
  ADD COLUMN "error" TEXT;

ALTER TABLE "UploadSession" ALTER COLUMN "legacy" SET DEFAULT false;

-- Preserve addressability of legacy sessions, including cancelled/finished ones.
UPDATE "UploadSession" u SET
  "mode" = CASE WHEN u."uploadId" IS NULL THEN 'local' ELSE 'multipart' END,
  "initialized" = true,
  "originalName" = f."originalName",
  "targetId" = COALESCE(f."episodeId", f."mediaId"),
  "kind" = CASE WHEN f."episodeId" IS NULL THEN 'movie' ELSE 'episode' END,
  "status" = CASE
    WHEN f."status" = 'READY' AND NOT f."deleted" THEN 'READY'::"UploadStatus"
    WHEN f."deleted" OR f."status" = 'DISABLED' THEN 'CANCELLED'::"UploadStatus"
    WHEN f."status" IN ('ERROR', 'PROCESSING') THEN 'ERROR'::"UploadStatus"
    ELSE 'UPLOADING'::"UploadStatus" END,
  "sourceComplete" = f."status" = 'READY' AND NOT f."deleted"
FROM "MediaFile" f WHERE f."storageId" = u."storageId" AND f."key" = u."key";
UPDATE "UploadSession" SET "status" = 'CANCELLED' WHERE "deleted" AND "status" <> 'READY';
CREATE TABLE "UploadPart" (
  "sessionId" UUID NOT NULL,
  "number" INTEGER NOT NULL,
  "size" INTEGER NOT NULL,
  "checksum" TEXT NOT NULL,
  "etag" TEXT,
  "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
  "updatedAt" TIMESTAMP(3) NOT NULL,
  CONSTRAINT "UploadPart_pkey" PRIMARY KEY ("sessionId", "number"),
  CONSTRAINT "UploadPart_number_check" CHECK ("number" BETWEEN 1 AND 1024),
  CONSTRAINT "UploadPart_size_check" CHECK ("size" > 0 AND "size" <= 67108864),
  CONSTRAINT "UploadPart_checksum_check" CHECK ("checksum" ~ '^[a-f0-9]{64}$'),
  CONSTRAINT "UploadPart_sessionId_fkey" FOREIGN KEY ("sessionId") REFERENCES "UploadSession"("id") ON DELETE CASCADE ON UPDATE CASCADE
);
CREATE INDEX "UploadSession_status_initialized_cleanedAt_idx" ON "UploadSession"("status", "initialized", "cleanedAt");
CREATE INDEX "UploadSession_userId_createdAt_idx" ON "UploadSession"("userId", "createdAt");
