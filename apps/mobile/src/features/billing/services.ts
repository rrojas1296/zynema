import { z } from "zod";
import { api } from "@/lib/api";
import type { HttpResponse } from "@/types/http";
import { billingRequestSchema, type PaymentDraft } from "./types";
import {
  bytesToBase64,
  evidenceValid,
  imageMime,
  MAX_EVIDENCE_BYTES,
  paymentPayload,
} from "./payment-utils";

export async function fetchRequests(signal: AbortSignal) {
  const { data } = await api.get<HttpResponse<unknown>>("/billing/requests", { signal });
  return z.array(billingRequestSchema).max(100).parse(data.data);
}
export async function submitPayment(draft: PaymentDraft) {
  const form = new FormData();
  form.append("payload", JSON.stringify(paymentPayload(draft)));
  if (draft.evidence) {
    if (!evidenceValid(draft.evidence))
      throw new Error("Vuelve a seleccionar una imagen JPEG, PNG o WebP de hasta 5 MiB.");
    const extension =
      draft.evidence.mimeType === "image/jpeg" ? "jpg" : draft.evidence.mimeType.split("/")[1];
    // React Native FormData accepts a local file descriptor; the server validates actual image bytes.
    form.append("evidence", {
      uri: draft.evidence.uri,
      type: draft.evidence.mimeType,
      name: `evidence.${extension}`,
    } as unknown as Blob);
  }
  await api.post("/billing/requests", form, {
    timeout: 60_000,
    headers: { "Content-Type": "multipart/form-data" },
  });
}
export async function fetchEvidence(id: string, signal: AbortSignal): Promise<string> {
  const { data } = await api.get<ArrayBuffer>(
    `/billing/requests/${encodeURIComponent(id)}/evidence`,
    { responseType: "arraybuffer", signal },
  );
  const bytes = new Uint8Array(data);
  const mime = imageMime(bytes);
  if (!mime || !bytes.length || bytes.length > MAX_EVIDENCE_BYTES)
    throw new Error("No se pudo abrir la imagen privada.");
  return `data:${mime};base64,${bytesToBase64(bytes)}`;
}
