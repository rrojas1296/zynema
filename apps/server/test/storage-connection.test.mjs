import { S3Client, S3ServiceException } from "@aws-sdk/client-s3";
import { Logger } from "@nestjs/common";
import assert from "node:assert/strict";
import { test } from "node:test";
import { S3StorageProvider } from "../node_modules/.cache/storage-tests/modules/storage/providers/s3-storage.provider.js";

const credentials = {
  type: "BACKBLAZE_B2",
  region: "us-east-005",
  endpoint: "https://s3.us-east-005.backblazeb2.com",
  bucket: "private-bucket",
  prefix: "private-prefix",
  accessKey: "private-id",
  secretKey: "private-secret",
};

function setup(t, send) {
  const provider = new S3StorageProvider(credentials);
  t.after(() => provider.destroy());
  t.mock.method(S3Client.prototype, "send", send);
  const logger = t.mock.method(Logger.prototype, "warn", () => {});
  return { provider, warnings: () => logger.mock.calls.map(({ arguments: [message] }) => message) };
}

function providerError(name, httpStatusCode) {
  return new S3ServiceException({
    name,
    $fault: "client",
    $metadata: { httpStatusCode },
    message: `Do not log ${credentials.secretKey} or ${credentials.bucket}`,
  });
}

test("reports the failing stage without logging credentials or the original message", async (t) => {
  const error = providerError("AccessDenied", 403);
  const { provider, warnings } = setup(t, async () => {
    throw error;
  });
  await assert.rejects(provider.testConnection(), (failure) => failure === error);
  assert.deepEqual(warnings(), [
    "Storage connection check failed: provider=BACKBLAZE_B2 stage=list code=AccessDenied httpStatus=403",
  ]);
});

test("a cleanup failure does not hide the original write failure", async (t) => {
  const writeError = providerError("SignatureDoesNotMatch", 403);
  const deleteError = providerError("AccessDenied", 403);
  const { provider, warnings } = setup(t, async (command) => {
    if (command.constructor.name === "PutObjectCommand") throw writeError;
    if (command.constructor.name === "DeleteObjectCommand") throw deleteError;
    return {};
  });
  await assert.rejects(provider.testConnection(), (failure) => failure === writeError);
  assert.deepEqual(warnings(), [
    "Storage connection check failed: provider=BACKBLAZE_B2 stage=write code=SignatureDoesNotMatch httpStatus=403",
    "Storage connection check failed: provider=BACKBLAZE_B2 stage=delete code=AccessDenied httpStatus=403",
  ]);
});
