import { BadRequestException } from "@nestjs/common";
import sharp from "sharp";

export const maxEvidenceBytes = 5 * 1024 * 1024;
export type EvidenceUpload = { buffer: Buffer; size: number };
export type ValidEvidence = { bytes: Uint8Array<ArrayBuffer>; mime: string };

export async function validateEvidence(file?: EvidenceUpload): Promise<ValidEvidence | null> {
  if (!file) return null;
  if (
    !file.buffer?.length ||
    file.buffer.length > maxEvidenceBytes ||
    file.size !== file.buffer.length
  )
    throw new BadRequestException("INVALID_EVIDENCE");
  try {
    const image = sharp(file.buffer, { failOn: "warning", limitInputPixels: 20_000_000 });
    const metadata = await image.metadata();
    const mimeTypes: Record<string, string> = {
      jpeg: "image/jpeg",
      png: "image/png",
      webp: "image/webp",
    };
    const mime = mimeTypes[metadata.format ?? ""];
    if (!mime || (metadata.pages ?? 1) !== 1) throw new Error("Unsupported image");
    // metadata alone does not decode pixels and would accept truncated/corrupt images.
    await image.raw().toBuffer();
    return { bytes: new Uint8Array(file.buffer), mime };
  } catch {
    throw new BadRequestException("INVALID_EVIDENCE");
  }
}
