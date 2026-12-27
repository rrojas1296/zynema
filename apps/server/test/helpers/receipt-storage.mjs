import { randomUUID } from "node:crypto";

// Isolated provider double: billing DB/HTTP suites must never upload to a real Cloudinary account.
export function receiptStorageFixture() {
  const assets = new Map();
  const deleted = [];
  let uploadCount = 0;
  return {
    assets,
    deleted,
    get uploadCount() {
      return uploadCount;
    },
    async upload(evidence) {
      const publicId = `payment-receipts/${randomUUID()}`;
      uploadCount++;
      assets.set(publicId, { bytes: new Uint8Array(evidence.bytes), mime: evidence.mime });
      return publicId;
    },
    async download(publicId, mime) {
      const asset = assets.get(publicId);
      if (!asset || asset.mime !== mime) throw new Error("RECEIPT_DOWNLOAD_FAILED");
      return asset.bytes;
    },
    async destroy(publicId) {
      deleted.push(publicId);
      assets.delete(publicId);
    },
  };
}
