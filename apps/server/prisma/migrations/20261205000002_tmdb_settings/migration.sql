-- Encrypted with AES-256-GCM using STORAGE_ENCRYPTION_KEY; never exposed in discovery.
ALTER TABLE "ServerSettings" ADD COLUMN "tmdbToken" TEXT;
